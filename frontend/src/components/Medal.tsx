import { Lock, type LucideIcon } from 'lucide-react'

// 탐정 배지 메달: 파란 테두리 + 흰 원 + 아이콘. 획득하면 한 번 튀어나온다.
export function Medal({ icon: Icon, earned, size = 64, animate = false }: { icon: LucideIcon; earned: boolean; size?: number; animate?: boolean }) {
  const ring = Math.max(3, Math.round(size / 16))
  return (
    <div
      className={`relative shrink-0 rounded-full ${earned ? 'medal-ring' : 'bg-line'} ${earned && animate ? 'medal-earned' : ''}`}
      style={{ width: size, height: size, padding: ring }}
    >
      <div className={`flex h-full w-full items-center justify-center rounded-full ${earned ? 'bg-white' : 'bg-bg'}`}>
        {earned ? (
          <Icon size={size * 0.42} strokeWidth={2.5} className="text-brand" />
        ) : (
          <Lock size={size * 0.34} strokeWidth={2.5} className="text-mute" />
        )}
      </div>
    </div>
  )
}
