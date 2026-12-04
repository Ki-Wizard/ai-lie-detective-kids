import { UNIT_FACTS } from './unitFacts'

// 교과서 패널에 섞어 넣는 "관련은 있지만 이번 라운드와 상관없는" 사실 문장.
// 전부 참인 문장만 둔다 (아이가 읽고 잘못 배우는 일이 없도록).
// 태양계는 직접 고른 문장, 다른 단원은 그 단원 근거 문장 전체(unitFacts.ts)에서 고른다.
const SOLAR_EXTRA = [
  '행성은 스스로 빛을 내지 못하고, 태양 빛을 반사해서 밝게 보인다.',
  '목성은 태양계 행성 가운데 가장 크다.',
  '수성은 태양계 행성 가운데 가장 작다.',
  '토성 둘레에는 뚜렷한 고리가 있다.',
  '별자리는 밤하늘의 별들을 이어 이름을 붙인 것이다.',
  '북극성은 북쪽 하늘에서 거의 움직이지 않는 것처럼 보인다.',
]

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

// 라운드 근거 문장 + 상관없는 문장 2개를 섞어 한 덩어리 본문으로 만든다.
// 순서·번호가 로봇 문장과 맞지 않아서, 아이가 본문에서 직접 찾아 맞춰 봐야 한다.
export function buildTextbookPage(refs: string[], unit = 'solar', extra = 2): string[] {
  const pool = unit === 'solar' ? SOLAR_EXTRA : (UNIT_FACTS[unit] ?? [])
  // 같은 대상(첫 단어)을 다루는 문장은 빼서 비슷한 문장이 겹쳐 보이지 않게 한다
  const subject = (t: string) => t.split(' ')[0].replace(/(은|는|이|가)$/, '')
  const taken = new Set(refs.map(subject))
  const fillers = shuffle(pool.filter((f) => !refs.includes(f) && !taken.has(subject(f)) && !refs.some((r) => r.includes(subject(f))))).slice(0, extra)
  return shuffle([...refs, ...fillers])
}
