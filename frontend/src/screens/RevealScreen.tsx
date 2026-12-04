import { ArrowRight, CircleCheck, Star, Trophy } from 'lucide-react'
import { useEffect } from 'react'
import type { RoundRecord } from '../App'
import { Confetti } from '../components/Decor'
import { Medal } from '../components/Medal'
import { Robot, SpeechBubble } from '../components/Robot'
import { REVEAL_LINES } from '../lib/lines'
import { sfx } from '../lib/sfx'
import { speak, stopSpeaking } from '../lib/tts'
import { LIE_TYPES } from '../lib/types'

// F-08 S4 정답 공개: 거짓말 하이라이트, 올바른 문장, 설명, 유형 배지, 라운드 점수.
// 이 화면은 어떤 경우에도 건너뛸 수 없다 (오개념이 남지 않게 하는 핵심 장치).
export function RevealScreen({ record, isLast, total, onNext }: { record: RoundRecord; isLast: boolean; total: number; onNext: () => void }) {
  const { round, input, result } = record
  const noLie = round.lie_index === null
  const type = round.lie_type ? LIE_TYPES[round.lie_type] : null

  const headline =
    noLie && result.is_correct ? REVEAL_LINES.noLieCorrect
    : noLie ? REVEAL_LINES.noLieWrong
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
      {result.is_correct && <Confetti />}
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
              <CircleCheck size={26} /> 정답!
            </>
          ) : (
            '다음엔 잡자!'
          )}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 gap-6">
        {/* 문장 다시 보기 */}
        <section className="flex flex-1 flex-col gap-3 overflow-auto">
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
          <div className="mt-2 flex items-center justify-between rounded-2xl bg-star/25 px-4 py-3 text-xl font-extrabold">
            <span>받은 별</span>
            <span className="score-pop flex items-center gap-1" style={{ animationDelay: '400ms' }}>
              <Star size={22} className="fill-star text-star-dark" />+{result.round_score}
            </span>
          </div>
          <div className="mt-2 text-right text-sm font-semibold text-sub">지금까지 {total}점</div>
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
