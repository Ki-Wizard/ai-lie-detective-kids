export const GRADE_BANDS = ['lower', 'middle', 'upper'] as const
export type GradeBand = (typeof GRADE_BANDS)[number]
export const DEFAULT_GRADE_BAND: GradeBand = 'middle'

export const GRADE_PROFILES = {
  lower: { label: '저학년', years: '1~2학년', hardRounds: 0, extraFacts: 0 },
  middle: { label: '중학년', years: '3~4학년', hardRounds: 1, extraFacts: 2 },
  upper: { label: '고학년', years: '5~6학년', hardRounds: 2, extraFacts: 3 },
} as const satisfies Record<GradeBand, {
  label: string
  years: string
  hardRounds: number
  extraFacts: number
}>
