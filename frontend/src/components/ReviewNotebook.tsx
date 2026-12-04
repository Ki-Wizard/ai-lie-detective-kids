import { BookOpen, ChevronDown, X } from 'lucide-react'
import { useRef } from 'react'
import type { RoundRecord } from '../App'

export function ReasonFeedback({ record }: { record: RoundRecord }) {
  const { round, input, result } = record
  if (result.reason_correct !== false) return null

  const picked = round.reason_options.find((option) => option.id === input.reason_id)
  const correct = round.reason_options.find((option) => option.correct)
  return (
    <dl aria-label="증거 카드 풀이" className="grid gap-2 sm:grid-cols-2">
      {picked && (
        <div className="rounded-xl border-2 border-line bg-white px-4 py-3">
          <dt className="text-sm font-bold text-sub">내가 고른 이유 · 오답</dt>
          <dd className="mt-1 text-lg font-bold">{picked.text}</dd>
        </div>
      )}
      {correct && (
        <div className="rounded-xl bg-truth-soft px-4 py-3">
          <dt className="text-sm font-bold text-sub">알맞은 이유</dt>
          <dd className="mt-1 text-lg font-bold">{correct.text}</dd>
        </div>
      )}
    </dl>
  )
}

function NotebookEntry({ record, number, first }: { record: RoundRecord; number: number; first: boolean }) {
  const { round, input, result } = record
  const picked = round.sentences.find((sentence) => sentence.idx === input.selected_index)
  const lie = round.sentences.find((sentence) => sentence.idx === round.lie_index)
  return (
    <details name="notebook-round" open={first} className="group rounded-2xl border-2 border-line bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 font-bold focus-visible:outline-brand">
        <span className="text-brand-dark">{number}라운드</span>
        <span>{result.is_correct ? '이유 다시 보기' : '판정 다시 보기'}</span>
        <ChevronDown size={20} aria-hidden="true" className="ml-auto group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t-2 border-line p-4">
        <dl className="space-y-2">
          <div>
            <dt className="text-sm font-bold text-sub">{result.is_correct ? '내가 찾은 거짓말' : '내가 고른 답'}</dt>
            <dd className="text-lg font-bold">{picked?.text ?? '거짓말 없음'}</dd>
          </div>
          {!result.is_correct && (
            <div>
              <dt className="text-sm font-bold text-sub">{lie ? '거짓말이었던 문장' : '정답'}</dt>
              <dd className="text-lg font-bold">{lie?.text ?? '모든 문장이 사실이야.'}</dd>
            </div>
          )}
        </dl>
        <ReasonFeedback record={record} />
        <div className="rounded-xl bg-brand-soft px-4 py-3">
          <h3 className="mb-1 text-sm font-bold text-sub">교과서 풀이</h3>
          {round.correct_text && !round.explanation.includes(round.correct_text) && (
            <p className="mb-1 text-lg font-extrabold">{round.correct_text}</p>
          )}
          <p>{round.explanation}</p>
        </div>
      </div>
    </details>
  )
}

export function ReviewNotebook({ records }: { records: readonly RoundRecord[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const entries = records
    .map((record, index) => ({ record, number: index + 1 }))
    .filter(({ record }) => !record.result.is_correct || record.result.reason_correct === false)

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 font-bold text-brand-dark hover:border-brand focus-visible:outline-brand">
        <BookOpen size={18} aria-hidden="true" /> 탐정 오답 수첩 <span>{entries.length}문제</span>
      </button>
      <dialog ref={dialog} aria-labelledby="notebook-title"
        className="m-auto max-h-[85dvh] w-xl max-w-[94vw] overflow-y-auto overscroll-contain rounded-3xl border-2 border-line bg-bg p-0 text-ink shadow-xl backdrop:bg-ink/40">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-line bg-bg px-5 py-3">
          <h2 id="notebook-title" className="text-2xl font-extrabold">탐정 오답 수첩</h2>
          <form method="dialog">
            <button type="submit" aria-label="오답 수첩 닫기" className="flex size-11 items-center justify-center rounded-full bg-white text-sub focus-visible:outline-brand">
              <X size={22} aria-hidden="true" />
            </button>
          </form>
        </header>
        <div className="space-y-3 p-5">
          {entries.length === 0 && <p className="text-lg font-bold">이번 판은 문장과 이유를 모두 맞혔어!</p>}
          {entries.map(({ record, number }, index) => (
            <NotebookEntry key={record.round.round_id} record={record} number={number} first={index === 0} />
          ))}
        </div>
      </dialog>
    </>
  )
}
