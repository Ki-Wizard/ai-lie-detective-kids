import { GripVertical } from 'lucide-react'
import { useRef, useState, type RefObject } from 'react'

// 증거 카드: 거짓말 문장 카드(target) 위로 끌어다 놓으면 제출.
// HTML5 drag&drop은 iPad 터치에서 안 되므로 pointer 이벤트로 직접 구현.
// 거의 안 움직이고 손을 떼면 "탭"으로 보고 바로 제출한다 (드래그가 어려운 아이 대비).
interface Props {
  text: string
  disabled?: boolean
  targetRef: RefObject<HTMLElement | null>
  onHover: (over: boolean) => void
  onDrop: () => void
}

export function EvidenceCard({ text, disabled, targetRef, onHover, onDrop }: Props) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const overTarget = (x: number, y: number) => {
    const r = targetRef.current?.getBoundingClientRect()
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  }

  return (
    <div
      role="button"
      aria-disabled={disabled}
      onPointerDown={(e) => {
        if (disabled) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { x: e.clientX, y: e.clientY }
        setDragging(true)
      }}
      onPointerMove={(e) => {
        if (!start.current) return
        setOffset({ x: e.clientX - start.current.x, y: e.clientY - start.current.y })
        onHover(overTarget(e.clientX, e.clientY))
      }}
      onPointerUp={(e) => {
        if (!start.current) return
        const moved = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y)
        start.current = null
        setDragging(false)
        onHover(false)
        if (moved < 10 || overTarget(e.clientX, e.clientY)) onDrop()
        setOffset({ x: 0, y: 0 })
      }}
      onPointerCancel={() => {
        start.current = null
        setDragging(false)
        onHover(false)
        setOffset({ x: 0, y: 0 })
      }}
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px) rotate(${dragging ? -3 : 0}deg) scale(${dragging ? 1.05 : 1})`,
        transition: dragging ? 'none' : 'transform 250ms cubic-bezier(0.2, 0.9, 0.3, 1.3)',
        touchAction: 'none',
        zIndex: dragging ? 30 : 1,
      }}
      className={`card relative flex cursor-grab items-center gap-3 px-5 py-4 text-lg font-semibold text-ink ${
        dragging ? 'cursor-grabbing border-brand shadow-xl' : 'shadow-[0_3px_0_var(--color-line)]'
      } ${disabled ? 'opacity-40' : ''}`}
    >
      <GripVertical size={20} className="shrink-0 text-mute" />
      <span>{text}</span>
    </div>
  )
}
