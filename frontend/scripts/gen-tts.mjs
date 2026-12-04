// 라운드 문장과 캐릭터 대사를 CLOVA Voice로 mp3 미리 생성 → public/audio/
// 실행: node scripts/gen-tts.mjs   (Node 22.18+, 키는 환경변수로)
//   CLOVA_KEY_ID, CLOVA_KEY      네이버 클라우드 CLOVA Voice API 키
//   CLOVA_SPEAKER (선택)          목소리. 기본 nara. 콘솔에서 들어보고 바꾸기
// 이미 만든 파일은 건너뛴다. rounds.json이 바뀌면 다시 실행하면 된다.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { REVEAL_LINES } from '../src/lib/lines.ts'

const { CLOVA_KEY_ID, CLOVA_KEY, CLOVA_SPEAKER = 'nara' } = process.env
if (!CLOVA_KEY_ID || !CLOVA_KEY) {
  console.error('CLOVA_KEY_ID, CLOVA_KEY 환경변수를 설정하세요.')
  process.exit(1)
}

const OUT = 'public/audio'
mkdirSync(OUT, { recursive: true })
const manifestPath = `${OUT}/manifest.json`
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}

const rounds = JSON.parse(readFileSync('public/rounds.json', 'utf8'))
const texts = new Set(Object.values(REVEAL_LINES))
for (const r of rounds) {
  r.sentences.forEach((s) => texts.add(s.text))
  texts.add(r.explanation)
}

let made = 0
for (const text of texts) {
  const file = `${CLOVA_SPEAKER}-${createHash('sha1').update(text).digest('hex').slice(0, 12)}.mp3`
  if (manifest[text] === file && existsSync(`${OUT}/${file}`)) continue
  const res = await fetch('https://naveropenapi.apigw.ntruss.com/tts-premium/v1/tts', {
    method: 'POST',
    headers: {
      'X-NCP-APIGW-API-KEY-ID': CLOVA_KEY_ID,
      'X-NCP-APIGW-API-KEY': CLOVA_KEY,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ speaker: CLOVA_SPEAKER, text, speed: '0', pitch: '0', format: 'mp3' }),
  })
  if (!res.ok) {
    console.error(`실패 (${res.status}): ${text}\n${await res.text()}`)
    process.exit(1)
  }
  writeFileSync(`${OUT}/${file}`, Buffer.from(await res.arrayBuffer()))
  manifest[text] = file
  made++
  console.log(`✓ ${text}`)
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
console.log(`완료: 새로 ${made}개, 전체 ${Object.keys(manifest).length}개`)
