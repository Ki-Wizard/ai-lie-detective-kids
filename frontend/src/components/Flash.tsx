// 화면 가운데 고무도장처럼 비스듬히 찍히는 문구 ("잠깐!", "증거 제출!")
export function Flash({ text, tone = 'lie', tilt = -8 }: { text: string; tone?: 'lie' | 'brand'; tilt?: number }) {
  const color = tone === 'lie' ? 'var(--color-lie)' : 'var(--color-brand)'
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      <div className="dim absolute inset-0 bg-bg/70" />
      <div style={{ transform: `rotate(${tilt}deg)` }}>
        <div
          className="stamp relative rounded-lg border-[6px] px-9 py-3 text-7xl font-extrabold tracking-wider"
          style={{ borderColor: color, color, outline: `2px solid ${color}`, outlineOffset: '5px' }}
        >
          {text}
        </div>
      </div>
    </div>
  )
}
