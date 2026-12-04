import { scoreAnswer } from './scoring'
import type { AnswerInput, AnswerResult, LieType, Report, Round } from './types'

// 서버(FastAPI)가 있으면 서버를 쓰고, 없거나 실패하면 rounds.json + localStorage 로 대체한다.
// 명세: "백엔드가 늦어지면 프론트가 rounds.json 을 정적 파일로 읽고, 답변 기록은 localStorage에 저장"
// VITE_USE_API=true 일 때만 서버를 먼저 시도한다.
const USE_API = import.meta.env.VITE_USE_API === 'true'
const STORE_KEY = 'lie-detective:sessions'

let mode: 'server' | 'local' = USE_API ? 'server' : 'local'
export const getMode = () => mode

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(`${res.status} ${path}`)
  return res.json()
}

async function withFallback<T>(server: () => Promise<T>, local: () => Promise<T> | T): Promise<T> {
  if (mode === 'server') {
    try {
      return await server()
    } catch (e) {
      console.warn('[api] 서버 실패, 로컬 모드로 전환', e)
      mode = 'local'
    }
  }
  return local()
}

// ---------- 로컬 구현 ----------
let roundCache: Round[] | null = null
async function loadRounds() {
  roundCache ??= await (await fetch('/rounds.json')).json()
  return roundCache!
}

const pick = <T,>(arr: T[], n: number) => [...arr].sort(() => Math.random() - 0.5).slice(0, n)

// 쉬움2 → 보통2 → 어려움1. 거짓말 없는 라운드 1개가 보통 슬롯 하나를 대신한다.
async function localRounds(unit: string): Promise<Round[]> {
  const all = (await loadRounds()).filter((r) => r.unit === unit)
  const lie = all.filter((r) => r.lie_index !== null)
  const noLie = all.filter((r) => r.lie_index === null)
  const easy = pick(lie.filter((r) => r.difficulty === 'easy'), 2)
  const normal = [...pick(lie.filter((r) => r.difficulty === 'normal'), 1), ...pick(noLie, 1)].sort(() => Math.random() - 0.5)
  const hard = pick(lie.filter((r) => r.difficulty === 'hard'), 1)
  return [...easy, ...normal, ...hard]
}

interface LocalSession { session_id: string; nickname: string; created_at: number; answers: (AnswerInput & AnswerResult & { lie_type?: LieType | null })[] }
const readStore = (): Record<string, LocalSession> => JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}')
const writeStore = (s: Record<string, LocalSession>) => localStorage.setItem(STORE_KEY, JSON.stringify(s))

// ---------- 공개 API ----------
export const api = {
  getRounds: (unit = 'solar', count = 5) =>
    withFallback(
      () => http<Round[]>(`/api/rounds?unit=${unit}&count=${count}`),
      () => localRounds(unit),
    ),

  createSession: (nickname: string) =>
    withFallback(
      () => http<{ session_id: string }>('/api/sessions', { method: 'POST', body: JSON.stringify({ nickname }) }),
      () => {
        const session_id = `local-${crypto.randomUUID()}`
        const store = readStore()
        store[session_id] = { session_id, nickname, created_at: Date.now(), answers: [] }
        writeStore(store)
        return { session_id }
      },
    ),

  // round 는 로컬 채점용. 서버 모드에서는 서버가 채점한다.
  submitAnswer: (sessionId: string, round: Round, input: AnswerInput) =>
    withFallback(
      () => http<AnswerResult>(`/api/sessions/${sessionId}/answers`, { method: 'POST', body: JSON.stringify(input) }),
      () => {
        const store = readStore()
        const s = store[sessionId] ?? { session_id: sessionId, nickname: '', created_at: Date.now(), answers: [] }
        const scored = scoreAnswer(round, input)
        const total_score = s.answers.reduce((t, a) => t + a.round_score, 0) + scored.round_score
        const result: AnswerResult = { round_id: round.round_id, ...scored, total_score }
        s.answers.push({ ...input, ...result, lie_type: round.lie_type })
        store[sessionId] = s
        writeStore(store)
        return result
      },
    ),

  getReport: (sessionId: string) =>
    withFallback(
      () => http<Report>(`/api/sessions/${sessionId}/report`),
      () => localReport(sessionId),
    ),
}

function localReport(sessionId: string): Report {
  const s = readStore()[sessionId]
  const answers = s?.answers ?? []
  const rate = (xs: typeof answers) => (xs.length ? xs.filter((a) => a.is_correct).length / xs.length : null)
  const checked = answers.filter((a) => a.checked_source)
  const types: (LieType | 'none')[] = ['L1', 'L2', 'L3', 'L4', 'none']
  return {
    nickname: s?.nickname ?? '',
    total_rounds: answers.length,
    correct_rounds: answers.filter((a) => a.is_correct).length,
    checked_rounds: checked.length,
    accuracy_checked: rate(checked),
    accuracy_unchecked: rate(answers.filter((a) => !a.checked_source)),
    by_type: types.map((t) => {
      const xs = answers.filter((a) => (a.lie_type ?? 'none') === t)
      return { type: t, total: xs.length, correct: xs.filter((a) => a.is_correct).length }
    }),
  }
}
