import { useMemo } from 'react'

// 시작 화면 그림: 로봇 뒤의 태양과 궤도. 손으로 그린 듯한 굵은 선, 단색.
export function OrbitArt({ size = 420 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 420 420" className="pointer-events-none absolute" aria-hidden>
      <circle cx="210" cy="210" r="150" fill="none" stroke="var(--color-line)" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
      <circle cx="210" cy="210" r="200" fill="none" stroke="var(--color-line)" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
      <g className="orbit-spin" style={{ transformOrigin: '210px 210px' }}>
        <circle cx="360" cy="210" r="14" fill="#f2a65a" />
        <circle cx="10" cy="210" r="9" fill="#7ea6f2" />
      </g>
      <g className="orbit-spin-slow" style={{ transformOrigin: '210px 210px' }}>
        <circle cx="210" cy="60" r="11" fill="#e8665f" />
      </g>
    </svg>
  )
}

// 정답 축하 꽃가루 (CSS만 사용)
const COLORS = ['#2f6bed', '#ffc43d', '#03b26c', '#f04452']
export function Confetti({ count = 40 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.5,
        dur: 1.6 + Math.random() * 1.2,
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.6,
      })),
    [count],
  )
  return (
    <>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
            borderRadius: p.round ? '9999px' : undefined,
          }}
        />
      ))}
    </>
  )
}
