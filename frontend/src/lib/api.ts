import { displayReport, localReport } from './report'
import { scoreAnswer } from './scoring'
import { readSession, saveSession, type SavedSession } from './sessionHistory'
import type { AnswerInput, AnswerResult, Level, Round, SessionReport } from './types'

// 서버(FastAPI)가 있으면 서버를 쓰고, 없거나 실패하면 rounds.json + localStorage 로 대체한다.
// 명세: "백엔드가 늦어지면 프론트가 rounds.json 을 정적 파일로 읽고, 답변 기록은 localStorage에 저장"
// VITE_USE_API=true 일 때만 서버를 먼저 시도한다.
const USE_API = import.meta.env.VITE_USE_API === 'true'
const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '')

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_ORIGIN + path, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(`${res.status} ${path}`)
  return res.json()
}

async function withFallback<T>(
  session: SavedSession | undefined, server: () => Promise<T>, local: () => Promise<T> | T,
): Promise<T> {
  if (USE_API && !session?.offline && !session?.session_id.startsWith('local-')) {
    try {
      return await server()
    } catch (e) {
      console.warn('[api] 서버 실패, 로컬 모드로 전환', e)
      if (session) saveSession({ ...(readSession(session.session_id) ?? session), offline: true })
    }
  }
  return local()
}

// ---------- 로컬 구현 ----------
// 단원·수준별 파일 (백엔드 data/ 의 같은 이름 파일과 같은 내용).
// 태양계는 처음 만든 이름(rounds.json, rounds.low.json)을 그대로 쓴다.
const roundFile = (unit: string, level: Level) =>
  unit === 'solar' ? (level === 'high' ? '/rounds.json' : '/rounds.low.json') : `/rounds.${unit}.${level}.json`
const roundCache: Record<string, Round[]> = {}
async function loadRounds(unit: string, level: Level) {
  const file = roundFile(unit, level)
  roundCache[file] ??= await (await fetch(file)).json()
  return roundCache[file]
}

const pick = <T,>(arr: T[], n: number) => [...arr].sort(() => Math.random() - 0.5).slice(0, n)

// 쉬움2 → 보통2 → 어려움1. 거짓말 없는 라운드 1개가 보통 슬롯 하나를 대신한다.
async function localRounds(unit: string, level: Level): Promise<Round[]> {
  const all = (await loadRounds(unit, level)).filter((r) => r.unit === unit)
  const lie = all.filter((r) => r.lie_index !== null)
  const noLie = all.filter((r) => r.lie_index === null)
  const easy = pick(lie.filter((r) => r.difficulty === 'easy'), 2)
  const normal = [...pick(lie.filter((r) => r.difficulty === 'normal'), 1), ...pick(noLie, 1)].sort(() => Math.random() - 0.5)
  const hard = pick(lie.filter((r) => r.difficulty === 'hard'), 1)
  return [...easy, ...normal, ...hard]
}

function sessionFor(id: string): SavedSession {
  const session = readSession(id)
  if (!session) throw new Error('현재 판의 세션 기록을 찾을 수 없어요.')
  return session
}

// ---------- 공개 API ----------
export const api = {
  getRounds: (sessionId: string, unit = 'solar', count = 5, level: Level = 'high') => {
    const query = new URLSearchParams({ unit, count: String(count), session_id: sessionId })
    if (level !== 'high') query.set('level', level)
    return withFallback(
      sessionFor(sessionId),
      () => http<Round[]>(`/api/rounds?${query}`),
      () => localRounds(unit, level),
    )
  },

  // level, unit 은 기본값(고학년, 태양계)이 아닐 때만 보낸다. 예전 서버도 기본 판은 그대로 받아 준다.
  createSession: async (nickname: string, level: Level = 'high', unit = 'solar') => {
    const body = { nickname, ...(level === 'high' ? {} : { level }), ...(unit === 'solar' ? {} : { unit }) }
    const created = await withFallback(
      undefined,
      () => http<{ session_id: string }>('/api/sessions', { method: 'POST', body: JSON.stringify(body) }),
      () => ({ session_id: `local-${crypto.randomUUID()}` }),
    )
    saveSession({ ...created, nickname, created_at: Date.now(), answers: [] })
    return created
  },

  // round 는 로컬 채점용. 서버 모드에서는 서버가 채점한다.
  submitAnswer: async (sessionId: string, round: Round, input: AnswerInput): Promise<AnswerResult> => {
    const session = sessionFor(sessionId)
    const recorded = session.answers.find((answer) => answer.round_id === round.round_id)
    if (recorded) return recorded
    const result = await withFallback(
      session,
      () => http<AnswerResult>(`/api/sessions/${sessionId}/answers`, { method: 'POST', body: JSON.stringify(input) }),
      () => {
        const scored = scoreAnswer(round, input)
        const previous = sessionFor(sessionId).answers.at(-1)?.total_score ?? 0
        return { round_id: round.round_id, ...scored, total_score: previous + scored.round_score }
      },
    )
    const latest = sessionFor(sessionId)
    const duplicate = latest.answers.find((answer) => answer.round_id === round.round_id)
    if (duplicate) return duplicate
    saveSession({ ...latest, answers: [...latest.answers, { ...input, ...result, lie_type: round.lie_type }] })
    return result
  },

  getReport: (sessionId: string) => withFallback(
    readSession(sessionId),
    async () => displayReport(await http<SessionReport>(`/api/sessions/${sessionId}/report`)),
    () => localReport(sessionFor(sessionId)),
  ),
}
