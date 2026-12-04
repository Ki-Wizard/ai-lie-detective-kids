import type { SavedSession } from './sessionHistory'
import type { LieType, Report, SessionReport } from './types'

const lieTypes: readonly LieType[] = ['L1', 'L2', 'L3', 'L4']
const ratio = (correct: number, attempts: number) => attempts ? correct / attempts : null

export function displayReport(report: SessionReport): Report {
  const types = lieTypes.map((type) => ({
    type, total: report.by_type[type].attempts, correct: report.by_type[type].correct,
  }))
  const lieAttempts = types.reduce((sum, row) => sum + row.total, 0)
  const lieCorrect = types.reduce((sum, row) => sum + row.correct, 0)
  const checked = report.source_checked_rounds
  const checkedCorrect = report.source_checked_correct_rounds
  return {
    nickname: report.nickname,
    total_rounds: report.answered_rounds,
    correct_rounds: report.correct_rounds,
    checked_rounds: checked,
    accuracy_checked: ratio(checkedCorrect, checked),
    accuracy_unchecked: ratio(report.correct_rounds - checkedCorrect, report.answered_rounds - checked),
    by_type: [...types, { type: 'none', total: report.answered_rounds - lieAttempts, correct: report.correct_rounds - lieCorrect }],
  }
}

export function localReport(session: SavedSession): Report {
  const { answers } = session
  const checked = answers.filter((answer) => answer.checked_source)
  const correct = answers.filter((answer) => answer.is_correct)
  function tally(type: LieType) {
    const attempts = answers.filter((answer) => answer.lie_type === type).length
    const hits = correct.filter((answer) => answer.lie_type === type).length
    return { attempts, correct: hits, accuracy: ratio(hits, attempts) }
  }
  return displayReport({
    nickname: session.nickname,
    total_rounds: 5,
    answered_rounds: answers.length,
    correct_rounds: correct.length,
    source_checked_rounds: checked.length,
    source_checked_correct_rounds: checked.filter((answer) => answer.is_correct).length,
    source_check_rate: ratio(checked.length, answers.length),
    by_type: { L1: tally('L1'), L2: tally('L2'), L3: tally('L3'), L4: tally('L4') },
  })
}
