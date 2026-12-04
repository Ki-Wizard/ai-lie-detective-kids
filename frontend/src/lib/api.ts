import { DEFAULT_GRADE_BAND, GRADE_PROFILES, type GradeBand } from './gradeBands'
import { displayReport, localReport } from './report'
import { scoreAnswer } from './scoring'
import { readSession, saveSession, type SavedSession } from './sessionHistory'
import { shuffled } from './shuffle'
import type { AnswerInput, AnswerResult, Round, SessionReport } from './types'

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
let roundCache: Round[] | null = null
async function loadRounds(): Promise<Round[]> {
  if (roundCache) return roundCache
  const response = await fetch('/rounds.json')
  if (!response.ok) throw new Error('문제 파일을 불러올 수 없어요.')
  const bank: Round[] = await response.json()
  roundCache = bank
  return bank
}

async function localRounds(unit: string, gradeBand: GradeBand): Promise<Round[]> {
  const pool = shuffled((await loadRounds()).filter((r) => r.unit === unit))
  const easy = pool.filter((r) => r.difficulty === 'easy')
  const hard = pool.filter((r) => r.difficulty === 'hard')
  const normalLie = pool.find((r) => r.difficulty === 'normal' && r.lie_index !== null)
  const truth = pool.find((r) => r.lie_index === null)
  if (!normalLie || !truth || easy.length + hard.length < 3) {
    throw new Error('이 단원의 다섯 문제를 구성할 수 없어요.')
  }
  const hardCount = Math.min(hard.length, Math.max(GRADE_PROFILES[gradeBand].hardRounds, 3 - easy.length))
  return [...easy.slice(0, 3 - hardCount), ...shuffled([normalLie, truth]), ...hard.slice(0, hardCount)]
}

function sessionFor(id: string): SavedSession {
  const session = readSession(id)
  if (!session) throw new Error('현재 판의 세션 기록을 찾을 수 없어요.')
  return session
}

// ---------- 공개 API ----------
export const api = {
  getRounds: async (sessionId: string, unit = 'solar', count = 5) => {
    const session = sessionFor(sessionId)
    if (session.rounds) return session.rounds
    const query = new URLSearchParams({ unit, count: String(count), session_id: sessionId })
    const rounds = await withFallback(
      session,
      () => http<Round[]>(`/api/rounds?${query}`),
      () => localRounds(unit, session.grade_band ?? DEFAULT_GRADE_BAND),
    )
    const latest = sessionFor(sessionId)
    if (latest.rounds) return latest.rounds
    saveSession({ ...latest, rounds })
    return rounds
  },

  createSession: async (nickname: string, gradeBand: GradeBand = DEFAULT_GRADE_BAND) => {
    const created = await withFallback(
      undefined,
      () => http<{ session_id: string }>('/api/sessions', {
        method: 'POST', body: JSON.stringify({ nickname, grade_band: gradeBand }),
      }),
      () => ({ session_id: `local-${crypto.randomUUID()}` }),
    )
    saveSession({ ...created, nickname, grade_band: gradeBand, created_at: Date.now(), answers: [] })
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
