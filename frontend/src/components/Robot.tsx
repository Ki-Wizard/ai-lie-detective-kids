// 척척박사: 화면 얼굴을 가진 단순한 로봇.
// 움직임: 몸 둥실, 머리 갸웃, 안테나 흔들림, 눈 깜빡임과 두리번, 상태별 반응(말하기 끄덕, 들킴 펄쩍+떨림, 기쁨 통통).
export type Mood = 'smug' | 'talk' | 'caught' | 'happy'

const INK = '#191f28'
const EYE = '#7cc4ff'

export function Robot({ mood = 'smug', size = 140, talking = false }: { mood?: Mood; size?: number; talking?: boolean }) {
  const eyes = (() => {
    switch (mood) {
      case 'smug':
        return (
          <>
            <rect x="46" y="66" width="20" height="7" rx="3.5" fill={EYE} />
            <rect x="94" y="66" width="20" height="7" rx="3.5" fill={EYE} />
          </>
        )
      case 'caught':
        return (
          <>
            <circle cx="56" cy="68" r="10" fill="none" stroke={EYE} strokeWidth="5" />
            <circle cx="104" cy="68" r="10" fill="none" stroke={EYE} strokeWidth="5" />
          </>
        )
      case 'happy':
        return (
          <>
            <path d="M46 72 q10 -14 20 0" stroke={EYE} strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M94 72 q10 -14 20 0" stroke={EYE} strokeWidth="6" fill="none" strokeLinecap="round" />
          </>
        )
      default:
        return (
          <>
            <rect x="49" y="58" width="14" height="20" rx="7" fill={EYE} />
            <rect x="97" y="58" width="14" height="20" rx="7" fill={EYE} />
          </>
        )
    }
  })()

  const mouth = talking ? (
    <rect x="70" y="88" width="20" height="8" rx="4" fill={EYE}>
      <animate attributeName="height" values="4;10;4" dur="0.28s" repeatCount="indefinite" />
    </rect>
  ) : mood === 'caught' ? (
    <circle cx="80" cy="94" r="6" fill={EYE} />
  ) : mood === 'smug' ? (
    <path d="M68 92 q12 6 24 -3" stroke={EYE} strokeWidth="5" fill="none" strokeLinecap="round" />
  ) : (
    <path d="M68 89 q12 10 24 0" stroke={EYE} strokeWidth="5" fill="none" strokeLinecap="round" />
  )

  // 상태별 전체 동작: 들킴은 펄쩍 뛰고 떨기, 기쁨은 통통, 말할 때는 끄덕, 평소엔 둥실
  const bodyAnim = mood === 'caught' ? 'robot-jump' : mood === 'happy' ? 'robot-hop' : talking ? 'robot-nod' : 'bob'
  // 깜빡임/두리번은 동그란 눈(평소, 말하기)일 때만
  const blinkable = mood === 'talk' || mood === 'smug'

  return (
    <svg width={size} height={size} viewBox="0 0 160 160" className="overflow-visible" aria-label="척척박사 로봇">
      <ellipse cx="80" cy="150" rx="40" ry="6" fill="#191f2814" className={`robot-shadow ${bodyAnim}-shadow`} />
      <g key={mood} className={bodyAnim}>
        <g className="robot-tilt">
          <g className="robot-antenna">
            <line x1="80" y1="20" x2="80" y2="34" stroke="#c5cdd8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="80" cy="17" r="6" fill="var(--color-brand)" className={talking || mood === 'caught' ? 'robot-ping' : ''} />
          </g>
          <rect x="22" y="34" width="116" height="96" rx="34" fill="white" stroke="#dde3ea" strokeWidth="3" />
          <rect x="34" y="46" width="92" height="66" rx="22" fill={INK} />
          <g className={blinkable ? 'robot-look' : mood === 'caught' ? 'shake' : ''}>
            <g className={blinkable ? 'robot-blink' : ''}>{eyes}</g>
          </g>
          {mouth}
          <rect x="12" y="70" width="10" height="26" rx="5" fill="#dde3ea" className="robot-ear-l" />
          <rect x="138" y="70" width="10" height="26" rx="5" fill="#dde3ea" className="robot-ear-r" />
        </g>
      </g>
    </svg>
  )
}

export function SpeechBubble({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'bottom' }) {
  return (
    <div className="rise relative rounded-2xl border-2 border-line bg-white px-5 py-4 text-lg leading-snug font-semibold text-ink">
      {children}
      {align === 'left' ? (
        <span className="absolute top-1/2 -left-[9px] h-4 w-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-line bg-white" />
      ) : (
        <span className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-line bg-white" />
      )}
    </div>
  )
}
