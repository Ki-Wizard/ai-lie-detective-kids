import { BookOpen, Check, House, RotateCcw, Search, Star, X } from 'lucide-react'
import { useEffect } from 'react'
import type { RoundRecord } from '../App'
import { Confetti } from '../components/Decor'
import { ConfidenceBar, confidenceOf } from '../components/Game'
import { Medal } from '../components/Medal'
import { ReviewNotebook } from '../components/ReviewNotebook'
import { Robot, SpeechBubble } from '../components/Robot'
import { sfx } from '../lib/sfx'
import { LIE_TYPES, type LieType } from '../lib/types'

// F-09 S5 세션 결과: 총점, 획득 배지, 유형별 정답 여부
export function ResultScreen({ nickname, records, onRestart, onHome, onReport }: { nickname: string; records: RoundRecord[]; onRestart: () => void; onHome: () => void; onReport: () => void }) {
  const total = records.reduce((t, r) => t + r.result.round_score, 0)
  const max = records.reduce((t, r) => t + (r.round.lie_index === null ? 15 : 20), 0)
  const earned = new Set(records.filter((r) => r.result.is_correct && r.round.lie_type).map((r) => r.round.lie_type as LieType))
  const checkedCount = records.filter((r) => r.input.checked_source).length
  const correctCount = records.filter((r) => r.result.is_correct).length
  // 별점은 최소 1개 (감점 없는 게임이라 아이가 빈손으로 끝나지 않게)
  const stars = total / max >= 0.8 ? 3 : total / max >= 0.5 ? 2 : 1
  const confidence = confidenceOf(records)
  const cheer = stars === 3 ? '최고의 탐정이야!' : stars === 2 ? '꽤 날카로운걸?' : '다음엔 더 잘 잡을 수 있어!'

  useEffect(() => {
    sfx.fanfare()
  }, [])

  return (
    <div className="m-auto flex w-full max-w-5xl flex-col gap-8">
      {stars >= 2 && <Confetti count={50} />}

      <div className="flex items-center gap-5">
        <Robot mood="caught" size={110} />
        <SpeechBubble>
          <span className="text-2xl font-extrabold">
            {confidence === 0 ? `항복이야, ${nickname} 탐정! 내 거짓말을 전부 잡았어.` : `${nickname} 탐정, 내 거짓말을 ${correctCount}번이나 잡았어! ${cheer}`}
          </span>
        </SpeechBubble>
        <div className="ml-auto w-56 shrink-0">
          <ConfidenceBar value={confidence} size="sm" />
        </div>
      </div>

      <div className="grid grid-cols-[0.9fr_1.1fr] gap-10">
        {/* 왼쪽: 점수와 배지 */}
        <section className="card flex flex-col items-center gap-6 px-8 pt-6 pb-7 text-center">
          <div className="-mt-10 rounded-full bg-brand px-5 py-1.5 text-base font-extrabold text-white shadow-[0_3px_0_var(--color-brand-dark)]">
            탐정 성적표
          </div>
          <div className="flex flex-col items-center">
            <div className="flex items-end gap-1" aria-label={`별 ${stars}개`}>
              {[0, 1, 2].map((i) => (
                <Star
                  key={i}
                  size={i === 1 ? 60 : 46}
                  strokeWidth={1.5}
                  className={`star-in ${i < stars ? 'fill-star text-star-dark' : 'fill-[#efe7d8] text-[#e2d6c0]'}`}
                  style={{ animationDelay: `${300 + i * 250}ms` }}
                />
              ))}
            </div>
            <div className="mt-3 text-6xl font-extrabold tracking-tight">
              {total}
              <span className="ml-2 text-2xl font-bold text-mute">/ {max}점</span>
            </div>
            <p className="mt-2 text-lg text-sub">
              {records.length}번 중 <b className="text-ink">{correctCount}번</b> 맞혔고, <b className="text-ink">{checkedCount}번</b>은 교과서를 보고 판단했어.
            </p>
          </div>

          <div>
            <div className="mb-3 text-base font-bold text-sub">모은 배지</div>
            <div className="flex justify-center gap-5">
              {(Object.keys(LIE_TYPES) as LieType[]).map((t) => {
                const has = earned.has(t)
                return (
                  <div key={t} className="flex w-[72px] flex-col items-center gap-2 text-center">
                    <Medal icon={LIE_TYPES[t].icon} earned={has} size={60} animate={has} />
                    <span className={`text-sm leading-tight font-bold ${has ? 'text-ink' : 'text-mute'}`}>{LIE_TYPES[t].badge}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 오른쪽: 라운드 기록 */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-sub">라운드 기록</h2>
            <ReviewNotebook records={records} />
          </div>
          <ol>
            {records.map((r, i) => {
              const wrongReason = r.result.reason_correct === false
              const StatusIcon = wrongReason ? Search : r.result.is_correct ? Check : X
              const statusColor = wrongReason ? 'bg-star/25 text-ink' : r.result.is_correct ? 'bg-truth text-white' : 'bg-line text-sub'
              return (
                <li key={r.round.round_id} className="flex items-center gap-4 border-b-2 border-line py-3.5 last:border-0">
                  <span className="w-5 text-lg font-extrabold text-mute">{i + 1}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full ${statusColor}`}>
                    <StatusIcon size={18} strokeWidth={3} aria-hidden="true" />
                    <span className="sr-only">{r.result.is_correct ? '문장 맞힘' : '판정 놓침'}</span>
                  </span>
                  <span className="flex-1 text-lg font-bold">
                    {r.round.lie_type ? LIE_TYPES[r.round.lie_type].name : '거짓말 없음'}
                    {wrongReason && <small className="ml-2 text-sm text-sub">이유 오답</small>}
                  </span>
                  {r.input.checked_source && <BookOpen size={20} className="text-brand" aria-label="교과서 확인" />}
                  <span className="w-14 text-right text-lg font-extrabold">+{r.result.round_score}</span>
                </li>
              )
            })}
          </ol>
        </section>
      </div>

      <div className="flex justify-end gap-3">
        <button className="btn btn-line" onClick={onReport}>
          부모님께 보여 주기
        </button>
        <button className="btn btn-line" onClick={onHome}>
          <House size={20} />처음으로
        </button>
        <button className="btn" onClick={onRestart}>
          <RotateCcw size={20} />단원 다시 고르기
        </button>
      </div>
    </div>
  )
}
