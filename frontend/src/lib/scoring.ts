import type { AnswerInput, Round } from './types'

// 명세서 행동 점수표.
// 정답 +10 / 확인 후 정답 +5 / 이유 정답 +5 / 오답 0 (감점 없음)
// 이유 단계는 "거짓말 문장을 맞혔을 때"만 나온다 (거짓말 없는 라운드, 오답이면 생략).
export function scoreAnswer(round: Round, a: AnswerInput) {
  const is_correct = a.selected_index === round.lie_index
  const reason = round.reason_options.find((r) => r.id === a.reason_id)
  const reason_correct = is_correct && round.lie_index !== null ? !!reason?.correct : null
  const points = {
    base: is_correct ? 10 : 0,
    check: is_correct && a.checked_source ? 5 : 0,
    reason: reason_correct ? 5 : 0,
  }
  return { is_correct, reason_correct, points, round_score: points.base + points.check + points.reason }
}

export function needsReason(round: Round, selected_index: number | null) {
  return round.lie_index !== null && selected_index === round.lie_index && round.reason_options.length > 0
}
