import { Lock } from 'lucide-react'
import { Robot, SpeechBubble } from '../components/Robot'
import type { Level } from '../lib/types'

const LEVELS: { id: Level; name: string; grade: string }[] = [
  { id: 'low', name: '저학년', grade: '1~3학년' },
  { id: 'high', name: '고학년', grade: '4~6학년' },
]

// F-02 S2 단원 선택: 태양계만 활성, 나머지는 잠금 (P1). 단원 목록은 P2에서 GET /api/units 로 교체.
const LOCKED = ['온도와 열', '용해와 용액', '날씨와 우리 생활', '물체의 운동', '산과 염기']

export function UnitScreen({ nickname, level, onLevel, onPick }: { nickname: string; level: Level | null; onLevel: (level: Level) => void; onPick: (unit: string) => void }) {
  const chosen = LEVELS.find((l) => l.id === level)
  return (
    <div className="m-auto flex w-full max-w-4xl flex-col gap-8">
      <div className="flex items-center gap-5">
        <Robot mood="talk" size={110} />
        <SpeechBubble>{chosen ? `${nickname} 탐정, 어떤 단원에서 내 거짓말을 찾아볼래?` : `${nickname} 탐정, 먼저 몇 학년인지 알려 줘!`}</SpeechBubble>
      </div>

      {/* 학년 고르기: 같은 단원이라도 수준에 맞는 문제가 나온다 */}
      <div className="grid grid-cols-2 gap-4" role="radiogroup" aria-label="학년 고르기">
        {LEVELS.map((l) => {
          const on = l.id === level
          return (
            <button
              key={l.id}
              role="radio"
              aria-checked={on}
              onClick={() => onLevel(l.id)}
              className={`btn btn-line justify-start gap-3 px-6 py-4 text-left ${on ? 'is-on' : ''}`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[3px] ${on ? 'border-brand' : 'border-line'}`}>
                {on && <span className="h-3 w-3 rounded-full bg-brand" />}
              </span>
              <span className="text-2xl font-extrabold">{l.name}</span>
              <span className="text-lg font-bold text-sub">{l.grade}</span>
            </button>
          )
        })}
      </div>

      {/* 열린 단원은 하나라 크게 */}
      <button
        onClick={() => onPick('solar')}
        disabled={!chosen}
        className="rise relative disabled:opacity-50 disabled:active:translate-y-0 flex items-center overflow-hidden rounded-[28px] bg-[#25336a] px-10 py-9 text-left text-white shadow-[0_6px_0_#16204a] transition active:translate-y-1 active:shadow-[0_2px_0_#16204a]"
      >
        <div className="relative z-10">
          <div className="text-base font-bold text-white/60">{chosen ? `${chosen.name} 과학 · ${chosen.grade}` : '학년을 먼저 골라 줘'}</div>
          <div className="mt-1 text-4xl font-extrabold">태양계와 별</div>
          <div className="mt-3 text-lg text-white/75">행성 순서, 크기, 달과 태양 이야기</div>
          <div className="mt-6 inline-flex items-center rounded-xl bg-star px-5 py-3 text-xl font-extrabold text-ink">수사하러 가기</div>
        </div>
        <svg className="absolute -right-6 top-1/2 -translate-y-1/2" width="300" height="220" viewBox="0 0 300 220" aria-hidden>
          <circle cx="210" cy="110" r="74" fill="#f2a65a" />
          <circle cx="186" cy="92" r="12" fill="#e08c3c" />
          <circle cx="232" cy="134" r="8" fill="#e08c3c" />
          <ellipse cx="210" cy="114" rx="122" ry="24" fill="none" stroke="#ffc43d" strokeWidth="7" transform="rotate(-14 210 114)" />
          <circle cx="62" cy="58" r="9" fill="#7ea6f2" />
          {[[28, 30], [120, 24], [150, 190], [40, 140], [270, 30], [285, 190]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 ? 2 : 3} fill="#ffffff" opacity="0.55" />
          ))}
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
