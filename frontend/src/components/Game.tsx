import { useEffect, useRef, useState } from 'react'
import type { RoundRecord } from '../App'
import { sfx } from '../lib/sfx'

// 게임 요소 모음: 척척박사 자신감 게이지(보스전), 행성 여행 지도, 연속 정답 콤보.

// 라운드마다 들르는 행성 (진행 표시와 여행 지도가 같은 색을 쓴다)
export const PLANETS = [
  { name: '수성', color: '#a9a196' },
  { name: '금성', color: '#e9b44c' },
  { name: '지구', color: '#4f86e8' },
  { name: '화성', color: '#e0674f' },
  { name: '목성', color: '#d98c4a' },
]

// 맞힐 때마다 척척박사의 자신감이 20씩 깎인다. 다섯 번 다 맞히면 0이 되어 항복.
export const HIT = 20
export const confidenceOf = (records: RoundRecord[]) => Math.max(0, 100 - HIT * records.filter((r) => r.result.is_correct).length)

// 마지막부터 거꾸로 센 연속 정답 수
export const streakOf = (records: RoundRecord[]) => {
  let n = 0
  for (let i = records.length - 1; i >= 0 && records[i].result.is_correct; i--) n++
  return n
}

// 받침 있으면 "으로", 없으면 "로" (예: 수성으로, 지구로)
const ro = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code % 28 !== 0 && code % 28 !== 8 ? '으로' : '로'
}

// 척척박사 자신감 게이지. from 과 value 가 다르면 깎이는 장면을 보여 준다.
export function ConfidenceBar({ value, from = value, size = 'md' }: { value: number; from?: number; size?: 'sm' | 'md' }) {
  const [shown, setShown] = useState(from)
  const hit = from > value

  useEffect(() => {
    if (!hit) return
    const t = setTimeout(() => {
      setShown(value)
      sfx.hit()
    }, 700)
    return () => clearTimeout(t)
  }, [hit, value])

  const low = shown <= 40
  return (
    <div className={`relative w-full ${size === 'sm' ? 'max-w-[220px]' : 'max-w-[300px]'}`} aria-label={`척척박사 자신감 ${value}%`}>
      <div className="mb-1 flex items-baseline justify-between text-sm font-extrabold">
        <span className="text-sub">척척박사 자신감</span>
        <span className={low ? 'text-lie' : 'text-ink'}>{shown}%</span>
      </div>
      <div key={shown} className={`h-4 overflow-hidden rounded-full border-2 border-ink/10 bg-white ${hit && shown === value ? 'hp-shake' : ''}`}>
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${shown}%`, background: low ? 'var(--color-lie)' : '#ff8a3d', boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.12)' }}
        />
      </div>
      {hit && shown === value && (
        <span className="damage-pop absolute -top-3 right-0 text-2xl font-extrabold text-lie">-{from - value}</span>
      )}
    </div>
  )
}

// 연속 정답 배지
export function ComboBadge({ streak }: { streak: number }) {
  useEffect(() => {
    if (streak >= 2) sfx.combo()
  }, [streak])
  if (streak < 2) return null
  return (
    <span className="combo-pop inline-flex -rotate-6 items-center rounded-xl bg-star px-3 py-1 text-xl font-extrabold text-ink shadow-[0_3px_0_var(--color-star-dark)]">
      {streak}연속!
    </span>
  )
}

// 라운드 사이 행성 여행 지도. 탐정 우주선이 다음 행성으로 날아간다. 화면을 누르면 바로 넘어간다.
export function TravelScreen({ index, confidence, onDone }: { index: number; confidence: number; onDone: () => void }) {
  const [arrived, setArrived] = useState(false)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const target = PLANETS[index % PLANETS.length]
  const last = index === PLANETS.length - 1

  useEffect(() => {
    sfx.whoosh()
    const fly = setTimeout(() => setArrived(true), 150)
    const done = setTimeout(() => doneRef.current(), 2300)
    return () => {
      clearTimeout(fly)
      clearTimeout(done)
    }
  }, [])

  // 지도 위 행성 위치 (%). 위아래로 살짝 굽은 길.
  const pos = (i: number) => ({ x: 10 + i * 20, y: i % 2 ? 38 : 62 })
  const from = index === 0 ? { x: 3, y: 85 } : pos(index - 1)
  const to = pos(index)
  const at = arrived ? to : from

  return (
    <button className="m-auto flex w-full max-w-5xl flex-col items-center gap-6 text-center" onClick={onDone} aria-label="다음 행성으로 바로 가기">
      <div className="rise">
        <div className="text-lg font-bold text-sub">{last ? '마지막 행성이야!' : `${index + 1}번째 수사`}</div>
        <h2 className="mt-1 text-5xl font-extrabold">
          <span style={{ color: target.color }}>{target.name}</span>
          {ro(target.name)} 출발!
        </h2>
      </div>

      <div className="relative h-[300px] w-full">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline
            points={PLANETS.map((_, i) => `${pos(i).x},${pos(i).y}`).join(' ')}
            fill="none"
            stroke="var(--color-line)"
            strokeWidth="0.8"
            strokeDasharray="1.5 2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: 4 }}
          />
        </svg>
        {PLANETS.map((p, i) => {
          const { x, y } = pos(i)
          const size = i === 4 ? 88 : i === index ? 72 : 60
          const done = i < index
          return (
            <div key={p.name} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2" style={{ left: `${x}%`, top: `${y}%` }}>
              <span
                className={`flex items-center justify-center rounded-full text-2xl font-extrabold text-white ${i === index ? 'planet-pulse' : ''} ${i > index ? 'opacity-35' : ''}`}
                style={{ width: size, height: size, background: p.color, boxShadow: 'inset -8px -8px 0 rgba(0,0,0,0.12)' }}
              >
                {done ? '★' : i + 1}
              </span>
              <span className={`text-base font-extrabold ${i === index ? 'text-ink' : 'text-mute'}`}>{p.name}</span>
            </div>
          )
        })}
        {/* 탐정 우주선 */}
        <div
          className="absolute -translate-x-1/2 -translate-y-[150%] transition-all duration-[1400ms] ease-in-out"
          style={{ left: `${at.x}%`, top: `${at.y}%` }}
        >
          <Rocket />
        </div>
      </div>

      <div className="flex w-full max-w-md flex-col items-center gap-2">
        <ConfidenceBar value={confidence} />
        <span className="text-sm font-bold text-mute">화면을 누르면 바로 출발해</span>
      </div>
    </button>
  )
}

function Rocket() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="rocket-bob" aria-hidden>
      <g transform="rotate(45 32 32)">
        <path d="M32 4c9 8 13 19 13 30v10H19V34c0-11 4-22 13-30z" fill="#ffffff" stroke="#1f2430" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="32" cy="25" r="6" fill="#7cc4ff" stroke="#1f2430" strokeWidth="3" />
        <path d="M19 36l-8 10h8zM45 36l8 10h-8z" fill="#f04452" stroke="#1f2430" strokeWidth="3" strokeLinejoin="round" />
        <path className="rocket-flame" d="M25 46c2 8 5 12 7 14 2-2 5-6 7-14z" fill="#ffc43d" />
      </g>
    </svg>
  )
}
