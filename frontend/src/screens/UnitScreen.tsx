import { Lock } from 'lucide-react'
import { Robot, SpeechBubble } from '../components/Robot'
import { GRADE_BANDS, GRADE_PROFILES, type GradeBand } from '../lib/gradeBands'

// F-02 S2 단원 선택: 태양계만 활성, 나머지는 잠금 (P1). 단원 목록은 P2에서 GET /api/units 로 교체.
const LOCKED = ['온도와 열', '용해와 용액', '날씨와 우리 생활', '물체의 운동', '산과 염기']

interface Props {
  nickname: string
  gradeBand: GradeBand
  onGradeChange: (band: GradeBand) => void
  onPick: (unit: string) => void
}

export function UnitScreen({ nickname, gradeBand, onGradeChange, onPick }: Props) {
  return (
    <div className="mx-auto my-auto flex max-h-full w-full max-w-4xl flex-col gap-5 overflow-y-auto px-1 pb-2">
      <div className="flex items-center gap-3 sm:gap-5">
        <Robot mood="talk" size={110} />
        <SpeechBubble>{nickname} 탐정, 몇 학년이야?</SpeechBubble>
      </div>

      <fieldset>
        <legend className="mb-2 text-lg font-extrabold">학년별 난이도</legend>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {GRADE_BANDS.map((band) => (
            <label
              key={band}
              className={`card btn-line flex cursor-pointer flex-col items-center justify-center gap-1 px-2 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand sm:flex-row sm:gap-3 ${gradeBand === band ? 'is-on' : ''}`}
            >
              <input
                type="radio" name="gradeBand" value={band} checked={gradeBand === band}
                onChange={() => onGradeChange(band)}
                className="h-4 w-4 shrink-0 accent-brand"
              />
              <span className="text-lg font-extrabold">{GRADE_PROFILES[band].label}</span>
              <span className="text-sm font-bold text-sub">{GRADE_PROFILES[band].years}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* 열린 단원은 하나라 크게 */}
      <button
        onClick={() => onPick('solar')}
        className="rise relative flex shrink-0 items-center overflow-hidden rounded-[28px] bg-ink px-6 py-6 text-left text-white shadow-[0_6px_0_#000] transition active:translate-y-1 active:shadow-[0_2px_0_#000] sm:px-10"
      >
        <div className="relative z-10">
          <div className="text-base font-bold text-white/60">초등 과학</div>
          <div className="mt-1 text-4xl font-extrabold">태양계와 별</div>
          <div className="mt-3 text-lg text-white/75">행성 순서, 크기, 달과 태양 이야기</div>
          <div className="mt-6 inline-flex items-center rounded-xl bg-star px-5 py-3 text-xl font-extrabold text-ink">수사하러 가기</div>
        </div>
        <svg className="absolute -right-2 bottom-3 h-auto w-28 sm:-right-6 sm:top-1/2 sm:bottom-auto sm:w-[300px] sm:-translate-y-1/2" width="300" height="220" viewBox="0 0 300 220" aria-hidden>
          <circle cx="210" cy="110" r="74" fill="#f2a65a" />
          <circle cx="186" cy="92" r="12" fill="#e08c3c" />
          <circle cx="232" cy="134" r="8" fill="#e08c3c" />
          <ellipse cx="210" cy="114" rx="122" ry="24" fill="none" stroke="#ffc43d" strokeWidth="7" transform="rotate(-14 210 114)" />
          <circle cx="62" cy="58" r="9" fill="#7ea6f2" />
          <circle cx="92" cy="176" r="6" fill="#e8665f" />
        </svg>
      </button>

      <div>
        <div className="mb-3 text-base font-bold text-sub">곧 열리는 단원</div>
        <div className="flex flex-wrap gap-2">
          {LOCKED.map((name) => (
            <span key={name} className="flex items-center gap-1.5 rounded-full border-2 border-line px-4 py-2 text-base font-bold text-mute">
              <Lock size={14} strokeWidth={2.75} />
              {name}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
