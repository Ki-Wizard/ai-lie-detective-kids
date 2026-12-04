import { ArrowRight, CircleCheck, Star, Trophy } from 'lucide-react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import type { RoundRecord } from '../App'
import { Confetti } from '../components/Decor'
import { ComboBadge, ConfidenceBar, HIT } from '../components/Game'
import { Medal } from '../components/Medal'
import { ReasonFeedback } from '../components/ReviewNotebook'
import { Robot, SpeechBubble } from '../components/Robot'
import { REVEAL_LINES } from '../lib/lines'
import { sfx } from '../lib/sfx'
import { speak, stopSpeaking } from '../lib/tts'
import { LIE_TYPES } from '../lib/types'

// F-08 S4 정답 공개: 거짓말 하이라이트, 올바른 문장, 설명, 유형 배지, 라운드 점수.
// 이 화면은 어떤 경우에도 건너뛸 수 없다 (오개념이 남지 않게 하는 핵심 장치).
export function RevealScreen({ record, isLast, total, confidence, streak, onNext }: {
  record: RoundRecord
  isLast: boolean
  total: number
  confidence: number
  streak: number
  onNext: () => void
}) {
  const { round, input, result } = record
  const noLie = round.lie_index === null
  const wrongReason = result.reason_correct === false
  const type = round.lie_type ? LIE_TYPES[round.lie_type] : null
  const boxRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const [banked, setBanked] = useState(result.round_score === 0)

  const headline =
    noLie && result.is_correct ? REVEAL_LINES.noLieCorrect
    : noLie ? REVEAL_LINES.noLieWrong
    : wrongReason ? REVEAL_LINES.wrongReason
    : result.is_correct ? REVEAL_LINES.caught
    : REVEAL_LINES.fooled

  // 대사와 설명을 따로 읽는다 (mp3 매핑 키가 문장 단위라서)
  useEffect(() => {
    let alive = true
    if (result.is_correct) {
      sfx.correct()
      if (round.lie_type) sfx.badge()
    } else sfx.wrong()
    const t = setTimeout(() => {
      speak(headline).then(() => {
        if (alive) speak(round.explanation)
      })
    }, 600)
    return () => {
      alive = false
      clearTimeout(t)
      stopSpeaking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = [
    { label: noLie ? '"거짓말 없음" 맞힘' : '거짓말 찾음', pts: result.points.base },
    { label: '교과서 보고 맞힘', pts: result.points.check },
    ...(!noLie ? [{ label: '증거 맞힘', pts: result.points.reason }] : []),
  ]

  return (
    <div className="flex h-full flex-col gap-6">
      {result.is_correct && !wrongReason && <Confetti />}
      <div className="flex items-center gap-5">
        <Robot mood={result.is_correct ? 'caught' : 'happy'} size={110} />
        <SpeechBubble>
          <span className="text-2xl font-extrabold">{headline}</span>
        </SpeechBubble>
        <span
          className={`score-pop ml-auto flex items-center gap-2 text-3xl font-extrabold ${result.is_correct ? 'text-truth' : 'text-sub'}`}
        >
          {result.is_correct ? (
            <>
              <CircleCheck size={26} /> {wrongReason ? '문장 정답' : '정답!'}
            </>
          ) : (
            '다음엔 잡자!'
          )}
        </span>
        <ComboBadge streak={result.is_correct ? streak : 0} />
        <span ref={pillRef} className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xl font-extrabold shadow-[0_3px_0_var(--color-line)]">
          <Star size={22} className="fill-star text-star" />
          <span key={String(banked)} className={banked && result.round_score > 0 ? 'score-pop' : ''}>
            {banked ? total : total - result.round_score}
          </span>
        </span>
      </div>
      {result.round_score > 0 && <StarFly from={boxRef} to={pillRef} count={Math.min(5, Math.ceil(result.round_score / 4))} onLand={() => setBanked(true)} />}

      <div className="flex min-h-0 flex-1 gap-6">
        {/* 문장 다시 보기 */}
        <section className="flex flex-1 flex-col gap-3 overflow-auto">
          <ReasonFeedback record={record} />
          {round.sentences.map((s) => {
            const isLie = s.idx === round.lie_index
            const wasPicked = input.selected_index === s.idx
            return (
              <div
                key={s.idx}
                className={`rise rounded-2xl border-2 px-6 py-4 text-lg font-semibold ${isLie ? 'border-lie bg-white' : 'border-line bg-white text-sub'}`}
                style={{ animationDelay: `${s.idx * 70}ms` }}
              >
                <div className="flex items-center gap-3">
                  {isLie && <span className="shrink-0 rounded-md bg-lie px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-white">거짓말</span>}
                  <span className={isLie ? 'text-lie line-through decoration-2' : ''}>{s.text}</span>
                  {wasPicked && !isLie && <span className="ml-auto shrink-0 rounded-full bg-bg px-3 py-1 text-xs font-bold text-sub">내가 고른 문장</span>}
                </div>
                {isLie && round.correct_text && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-truth-soft px-4 py-3 text-xl text-ink">
                    <CircleCheck size={24} className="mt-0.5 shrink-0 text-truth" />
                    <span>{round.correct_text}</span>
                  </div>
                )}
              </div>
            )
          })}
          <div className="relative mt-4 ml-2 max-w-[560px] -rotate-1 rounded-md bg-white px-6 pt-6 pb-5 shadow-[0_3px_0_var(--color-line)]">
            <span className="absolute -top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 rotate-2 rounded-sm bg-star/45" aria-hidden />
            <div className="text-sm font-bold text-sub">척척박사의 반성문</div>
            <p className="mt-1 text-xl leading-relaxed font-bold text-ink">{round.explanation}</p>
          </div>
        </section>

        {/* 유형 배지 + 점수: 카드 겹겹이 대신 한 줄기로 읽히게 */}
        <aside className="flex w-80 shrink-0 flex-col">
          <div className="pb-5">
            <ConfidenceBar value={confidence} from={result.is_correct ? confidence + HIT : confidence} />
            {result.is_correct && confidence === 0 && <div className="mt-2 text-base font-extrabold text-lie">척척박사 항복! 자신감이 바닥났어</div>}
          </div>
          {type && (
            <div className="rise flex items-center gap-4 pb-5">
              <Medal icon={type.icon} earned={result.is_correct} size={72} animate />
              <div className="min-w-0">
                <div className="text-xl leading-tight font-extrabold">{type.name}</div>
                <div className={`mt-1 text-base font-bold ${result.is_correct ? 'text-brand' : 'text-mute'}`}>
                  {result.is_correct ? `${type.badge} 배지를 받았어` : `${type.badge} 배지는 다음에`}
                </div>
              </div>
            </div>
          )}
          {type && (
            <p className="border-t-2 border-line py-4 text-base leading-relaxed text-sub">
              <b className="text-ink">탐정 팁</b> {type.tip}
            </p>
          )}
          <ul className="border-t-2 border-line pt-3 text-base">
            {rows.map((c) => (
              <li key={c.label} className="flex justify-between py-1">
                <span className="text-sub">{c.label}</span>
                <span className={`font-bold ${c.pts > 0 ? 'text-ink' : 'text-mute'}`}>+{c.pts}</span>
              </li>
            ))}
          </ul>
          <div ref={boxRef} className="mt-2 flex items-center justify-between rounded-2xl bg-star/25 px-4 py-3 text-xl font-extrabold">
            <span>받은 별</span>
            <span className="score-pop flex items-center gap-1" style={{ animationDelay: '400ms' }}>
              <Star size={22} className="fill-star text-star-dark" />+{result.round_score}
            </span>
          </div>
          <button className="btn mt-auto py-5 text-xl" onClick={onNext}>
            {isLast ? (
              <>
                결과 보기 <Trophy size={22} />
              </>
            ) : (
              <>
                다음 라운드 <ArrowRight size={22} />
              </>
            )}
          </button>
        </aside>
      </div>
    </div>
  )
}

// 받은 별이 오른쪽 위 점수판으로 날아간다. 다 도착하면 점수가 올라간다.
function StarFly({ from, to, count, onLand }: { from: RefObject<HTMLElement | null>; to: RefObject<HTMLElement | null>; count: number; onLand: () => void }) {
  const [stars, setStars] = useState<{ x: number; y: number; dx: number; dy: number }[]>([])
  const [go, setGo] = useState(false)
  const landRef = useRef(onLand)
  landRef.current = onLand

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    timers.push(
      setTimeout(() => {
        const a = from.current?.getBoundingClientRect()
        const b = to.current?.getBoundingClientRect()
        if (!a || !b) return landRef.current()
        const sx = a.right - 50
        const sy = a.top + a.height / 2 - 14
        setStars(Array.from({ length: count }, (_, i) => ({ x: sx - i * 10, y: sy, dx: b.left + 30 - (sx - i * 10), dy: b.top + b.height / 2 - 14 - sy })))
        timers.push(setTimeout(() => setGo(true), 30))
        for (let i = 0; i < count; i++) timers.push(setTimeout(() => sfx.coin(), 700 + i * 90))
        timers.push(setTimeout(() => landRef.current(), 760 + count * 90))
      }, 1200),
    )
    return () => timers.forEach(clearTimeout)
  }, [from, to, count])

  return (
    <>
      {stars.map((s, i) => (
        <Star
          key={i}
          size={28}
          className="fly-star fill-star text-star-dark"
          style={{
            left: s.x,
            top: s.y,
            transform: go ? `translate(${s.dx}px, ${s.dy}px) scale(0.7)` : 'none',
            opacity: go ? 0 : 1,
            transitionDelay: `${i * 90}ms, ${650 + i * 90}ms`,
          }}
        />
      ))}
    </>
  )
}
