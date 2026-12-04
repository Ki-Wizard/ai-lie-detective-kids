import { shuffled } from './shuffle'

// 교과서 패널에 섞어 넣는 "관련은 있지만 이번 라운드와 상관없는" 사실 문장.
// 전부 참인 문장만 둔다 (아이가 읽고 잘못 배우는 일이 없도록).
// 단원이 늘어나면 단원별로 나눈다.
const SOLAR_EXTRA = [
  '행성은 스스로 빛을 내지 못하고, 태양 빛을 반사해서 밝게 보인다.',
  '목성은 태양계 행성 가운데 가장 크다.',
  '수성은 태양계 행성 가운데 가장 작다.',
  '토성 둘레에는 뚜렷한 고리가 있다.',
  '별자리는 밤하늘의 별들을 이어 이름을 붙인 것이다.',
  '북극성은 북쪽 하늘에서 거의 움직이지 않는 것처럼 보인다.',
]

// 저학년은 근거를 원문 순서로 읽고, 다른 학년은 섞인 본문에서 직접 찾는다.
export function buildTextbookPage(refs: string[], extra = 2): string[] {
  if (extra === 0) return [...refs]
  // 같은 대상(첫 단어)을 다루는 문장은 빼서 비슷한 문장이 겹쳐 보이지 않게 한다
  const subject = (t: string) => t.split(' ')[0].replace(/(은|는|이|가)$/, '')
  const taken = new Set(refs.map(subject))
  const fillers = shuffled(SOLAR_EXTRA.filter((f) => !taken.has(subject(f)) && !refs.some((r) => r.includes(subject(f))))).slice(0, extra)
  return shuffled([...refs, ...fillers])
}
