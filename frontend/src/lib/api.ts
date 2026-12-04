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
// 수준별로 다른 파일 (백엔드 data/rounds.json, data/rounds.low.json 과 같은 내용)
const ROUND_FILES: Record<Level, string> = { high: '/rounds.json', low: '/rounds.low.json' }
const roundCache: Partial<Record<Level, Round[]>> = {}
async function loadRounds(level: Level) {
  roundCache[level] ??= await (await fetch(ROUND_FILES[level])).json()
  return roundCache[level]!
}

const pick = <T,>(arr: T[], n: number) => [...arr].sort(() => Math.random() - 0.5).slice(0, n)

// 쉬움2 → 보통2 → 어려움1. 거짓말 없는 라운드 1개가 보통 슬롯 하나를 대신한다.
async function localRounds(unit: string, level: Level): Promise<Round[]> {
  const all = (await loadRounds(level)).filter((r) => r.unit === unit)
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

  // level 은 저학년일 때만 보낸다. 수준을 모르는 예전 서버도 고학년 판은 그대로 받아 준다.
  createSession: async (nickname: string, level: Level = 'high') => {
    const body = level === 'high' ? { nickname } : { nickname, level }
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
