import type { GradeBand } from './gradeBands'
import type { AnswerInput, AnswerResult, LieType, Round } from './types'

export type SavedAnswer = AnswerInput & AnswerResult & { readonly lie_type?: LieType | null }
export interface SavedSession {
  readonly session_id: string
  readonly nickname: string
  readonly grade_band?: GradeBand
  readonly rounds?: Round[]
  readonly created_at: number
  readonly answers: readonly SavedAnswer[]
  readonly offline?: boolean
}

const legacyKey = 'lie-detective:sessions'
const sessionKey = (id: string) => `lie-detective:session:${id}`
let active: SavedSession | undefined

export function readSession(id: string): SavedSession | undefined {
  if (active?.session_id === id) return active
  try {
    const saved = localStorage.getItem(sessionKey(id))
    if (saved) return JSON.parse(saved)
    const legacy: Record<string, SavedSession> = JSON.parse(localStorage.getItem(legacyKey) ?? '{}')
    return legacy[id]
  } catch {
    return undefined
  }
}

export function saveSession(session: SavedSession) {
  active = session
  try {
    localStorage.setItem(sessionKey(session.session_id), JSON.stringify(session))
  } catch {
    // 저장 공간이 막혀도 현재 탭에서 진행 중인 판의 기록은 유지한다.
  }
}
