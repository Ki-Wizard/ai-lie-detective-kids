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

// 화면 뒤 배경: 귀퉁이에 걸친 큰 행성 두 개와 작은 점 별. 낮은 대비로, 내용보다 눈에 띄지 않게.
const DOTS: [number, number, number][] = [
  [8, 22, 5], [18, 70, 4], [30, 12, 3], [46, 88, 4], [62, 8, 5], [74, 60, 3], [88, 34, 4], [94, 78, 5], [54, 40, 3],
]
export function SkyBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -top-36 -right-28 h-[340px] w-[340px] rounded-full bg-[#ffe7a8] opacity-45" />
      <div className="absolute -bottom-44 -left-36 h-[380px] w-[380px] rounded-full bg-[#dce7fb] opacity-70" />
      <svg className="absolute -bottom-44 -left-36 opacity-70" width="380" height="380" viewBox="0 0 380 380">
        <ellipse cx="190" cy="190" rx="240" ry="46" fill="none" stroke="#c4d5f6" strokeWidth="10" transform="rotate(-18 190 190)" />
      </svg>
      {DOTS.map(([x, y, r], i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#e7dcc8]"
          style={{ left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2 }}
        />
      ))}
    </div>
  )
}

// 로봇이 올라서 있는 작은 달
export function MoonStage({ width = 180 }: { width?: number }) {
  return (
    <svg width={width} height={width * 0.22} viewBox="0 0 180 40" aria-hidden className="-mt-8">
      <ellipse cx="90" cy="20" rx="88" ry="18" fill="#efe5d2" />
      <ellipse cx="90" cy="16" rx="80" ry="12" fill="#f6efe2" />
      <ellipse cx="52" cy="18" rx="10" ry="3.5" fill="#e4d7bf" />
      <ellipse cx="120" cy="14" rx="7" ry="2.5" fill="#e4d7bf" />
      <ellipse cx="96" cy="24" rx="5" ry="2" fill="#e4d7bf" />
    </svg>
  )
}
