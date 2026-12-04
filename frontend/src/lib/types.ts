import { Hash, Megaphone, Puzzle, ScrollText, type LucideIcon } from 'lucide-react'

// 명세서 "데이터 구조와 API" 기준. 프론트·백엔드·AI 파이프라인 공통 형식.
export type LieType = 'L1' | 'L2' | 'L3' | 'L4'
export type Difficulty = 'easy' | 'normal' | 'hard'
// 저학년(3~4학년) / 고학년(5~6학년) 문제 묶음
export type Level = 'low' | 'high'

export interface Round {
  round_id: string
  unit: string
  difficulty: Difficulty
  sentences: { idx: number; text: string }[]
  lie_index: number | null // 거짓말 없는 라운드는 null
  lie_type: LieType | null
  correct_text: string | null
  explanation: string
  source_refs: string[]
  reason_options: { id: string; text: string; correct: boolean }[] // 거짓말 없는 라운드는 빈 배열
}

// POST /api/sessions/{id}/answers 요청
export interface AnswerInput {
  round_id: string
  selected_index: number | null // null = "거짓말 없음"
  checked_source: boolean
  reason_id: string | null // 이유 단계를 건너뛰면 null
  elapsed_ms: number
}

// POST /api/sessions/{id}/answers 응답
export interface AnswerResult {
  round_id: string
  is_correct: boolean
  reason_correct: boolean | null
  points: { base: number; check: number; reason: number }
  round_score: number
  total_score: number
}

export const LIE_TYPES: Record<LieType, { name: string; badge: string; icon: LucideIcon; tip: string }> = {
  L1: { name: '그럴듯한 가짜 숫자', badge: '숫자 탐정', icon: Hash, tip: '숫자가 나오면 한 번 더 확인하기' },
  L2: { name: '없는 출처', badge: '출처 탐정', icon: ScrollText, tip: '누가 말했는지보다 내용이 맞는지 확인하기' },
  L3: { name: '사실과 거짓 섞기', badge: '짜깁기 탐정', icon: Puzzle, tip: '문장의 앞부분과 뒷부분을 따로 확인하기' },
  L4: { name: '자신만만한 단정', badge: '확신 탐정', icon: Megaphone, tip: '"확실해"라는 말에 속지 않기' },
}

// GET /api/sessions/{id}/report 응답. 비율은 0~1, 시도 수가 0이면 null.
export interface SessionReport {
  readonly nickname: string
  readonly total_rounds: number
  readonly answered_rounds: number
  readonly correct_rounds: number
  readonly source_checked_rounds: number
  readonly source_checked_correct_rounds: number
  readonly source_check_rate: number | null
  readonly by_type: Record<LieType, { attempts: number; correct: number; accuracy: number | null }>
}

// 부모 리포트 화면에 표시하는 통계
export interface Report {
  nickname: string
  total_rounds: number
  correct_rounds: number
  checked_rounds: number // 판정 전에 교과서를 연 라운드 수
  accuracy_checked: number | null // 확인하고 판단했을 때 정답률
  accuracy_unchecked: number | null // 확인 없이 판단했을 때 정답률
  by_type: { type: LieType | 'none'; total: number; correct: number }[]
}
