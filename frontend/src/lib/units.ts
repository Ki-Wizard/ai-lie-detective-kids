import { Droplets, HeartPulse, Orbit, PawPrint, Sprout, type LucideIcon } from 'lucide-react'

// 단원 목록. id 는 백엔드 Unit 과 같다.
export interface UnitInfo {
  id: string
  name: string
  desc: string
  icon: LucideIcon
  color: string
  shadow: string
}

export const UNITS: UnitInfo[] = [
  { id: 'solar', name: '태양계와 별', desc: '행성, 달, 태양', icon: Orbit, color: '#25336a', shadow: '#16204a' },
  { id: 'animal', name: '동물의 생활', desc: '곤충, 한살이, 숨쉬기', icon: PawPrint, color: '#d9733b', shadow: '#a9531f' },
  { id: 'plant', name: '식물의 한살이', desc: '씨, 뿌리, 잎, 열매', icon: Sprout, color: '#3a9358', shadow: '#26703f' },
  { id: 'water', name: '물의 변신', desc: '얼음, 물, 수증기', icon: Droplets, color: '#2f7fc8', shadow: '#1d5e9c' },
  { id: 'body', name: '우리 몸', desc: '뼈, 소화, 심장', icon: HeartPulse, color: '#d4547a', shadow: '#a63a5a' },
]

export const unitName = (id: string) => UNITS.find((u) => u.id === id)?.name ?? '과학'
