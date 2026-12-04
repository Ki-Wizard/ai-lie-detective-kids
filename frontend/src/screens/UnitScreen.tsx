import { Robot, SpeechBubble } from '../components/Robot'
import type { Level } from '../lib/types'
import { UNITS } from '../lib/units'

const LEVELS: { id: Level; name: string; grade: string }[] = [
  { id: 'low', name: '저학년', grade: '1~3학년' },
  { id: 'high', name: '고학년', grade: '4~6학년' },
]

// F-02 S2 단원 선택: 학년을 고른 뒤 단원 5개 중 하나를 고른다.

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

      {/* 단원 5개. 학년을 고르기 전에는 누를 수 없다 */}
      <div>
        <div className="mb-3 text-base font-bold text-sub">{chosen ? `${chosen.name} 과학 · ${chosen.grade}` : '학년을 먼저 골라 줘'}</div>
        <div className="grid grid-cols-5 gap-3">
          {UNITS.map((u, i) => {
            const Icon = u.icon
            return (
              <button
                key={u.id}
                onClick={() => onPick(u.id)}
                disabled={!chosen}
                className="rise relative flex h-[200px] flex-col overflow-hidden rounded-[24px] px-4 pt-5 pb-4 text-left text-white transition active:translate-y-1 disabled:opacity-45 disabled:active:translate-y-0"
                style={{ background: u.color, boxShadow: `0 6px 0 ${u.shadow}`, animationDelay: `${i * 60}ms` }}
              >
                <span className="absolute -right-5 -bottom-5 h-24 w-24 rounded-full bg-white/10" aria-hidden />
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                  <Icon size={28} strokeWidth={2.5} />
                </span>
                <span className="mt-auto text-xl leading-tight font-extrabold">{u.name}</span>
                <span className="mt-1 text-sm font-semibold text-white/75">{u.desc}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
