// 음성 재생. 우선순위:
//   1) 미리 만든 mp3 (public/audio/manifest.json 에 문장 → 파일 매핑). 자연스러운 목소리, 행사장 네트워크 영향 없음.
//      scripts/gen-tts.mjs 로 라운드 문장을 한 번에 생성한다.
//   2) 브라우저 TTS 중 가장 자연스러운 한국어 목소리 (Edge의 "Natural" 목소리가 가장 좋음).
// iPad Safari는 사용자 탭 안에서 한 번 재생해야 이후 자동 재생이 되므로, 시작 버튼에서 unlockTts()를 부른다.
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
const audio = typeof Audio !== 'undefined' ? new Audio() : undefined
let voice: SpeechSynthesisVoice | undefined
let manifest: Record<string, string> = {}
let muted = false

// 목소리 설정: 사용자가 고른 목소리 이름 + 귀엽게(음높이·속도 살짝 올림). localStorage에 저장.
const PREF_KEY = 'lie-detective:voice'
type VoicePref = { name: string | null; cute: boolean }
let pref: VoicePref = (() => {
  try {
    return { name: null, cute: true, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') }
  } catch {
    return { name: null, cute: true }
  }
})()
export const getVoicePref = () => pref
export function setVoicePref(p: Partial<VoicePref>) {
  pref = { ...pref, ...p }
  localStorage.setItem(PREF_KEY, JSON.stringify(pref))
  pickVoice()
}
export const koreanVoices = () => (synth?.getVoices() ?? []).filter((v) => v.lang.replace('_', '-').startsWith('ko'))

fetch('/audio/manifest.json')
  .then((r) => (r.ok ? r.json() : {}))
  .then((m) => (manifest = m))
  .catch(() => {})

// 순서: 사용자가 고른 목소리 > 어린이·밝은 신경망 목소리 > Edge 신경망 목소리 > Google > 그 외 한국어
function pickVoice() {
  const ko = koreanVoices()
  voice =
    ko.find((v) => v.name === pref.name) ??
    ko.find((v) => /seohyeon|jimin|yujin/i.test(v.name)) ??
    ko.find((v) => /natural/i.test(v.name) && /sunhi|seoyeon|yuna/i.test(v.name)) ??
    ko.find((v) => /natural|online|neural/i.test(v.name)) ??
    ko.find((v) => /google/i.test(v.name)) ??
    ko[0]
}
synth?.addEventListener?.('voiceschanged', pickVoice)
pickVoice()

// iOS 오디오 잠금 해제용 0.1초 무음 WAV
function silentWav() {
  const n = 800
  const buf = new DataView(new ArrayBuffer(44 + n))
  const w = (o: number, t: string) => [...t].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); buf.setUint32(4, 36 + n, true); w(8, 'WAVEfmt ')
  buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true)
  buf.setUint32(24, 8000, true); buf.setUint32(28, 8000, true); buf.setUint16(32, 1, true); buf.setUint16(34, 8, true)
  w(36, 'data'); buf.setUint32(40, n, true)
  for (let i = 0; i < n; i++) buf.setUint8(44 + i, 128)
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
}

export function unlockTts() {
  if (audio) {
    audio.src = silentWav()
    audio.play().catch(() => {})
  }
  if (synth) {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    synth.speak(u)
  }
}

export function setMuted(m: boolean) {
  muted = m
  if (m) stopSpeaking()
}
export const isMuted = () => muted

export const voiceSource = () => (Object.keys(manifest).length ? 'mp3' : voice?.name ?? '(없음)')

// 데모 환경 점검용: Edge 신경망 목소리(또는 mp3)가 잡혔는지. 목소리 목록은 늦게 로드되므로 콜백으로 알린다.
export function onVoiceReady(cb: (natural: boolean, name: string) => void) {
  const check = () => {
    pickVoice()
    cb(Object.keys(manifest).length > 0 || /natural|online|neural/i.test(voice?.name ?? ''), voice?.name ?? '없음')
  }
  check()
  synth?.addEventListener?.('voiceschanged', check)
  const t = setTimeout(check, 1500)
  return () => {
    synth?.removeEventListener?.('voiceschanged', check)
    clearTimeout(t)
  }
}

let current: (() => void) | null = null

// 끝나면 resolve. onend가 안 오는 브라우저를 대비해 글자 수 기반 타임아웃을 둔다.
export function speak(text: string): Promise<void> {
  stopSpeaking()
  const fallbackMs = Math.max(1200, text.length * 110)
  if (muted) return new Promise((r) => setTimeout(r, Math.min(fallbackMs, 1500)))

  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      current = null
      resolve()
    }
    const timer = setTimeout(finish, fallbackMs + 4000)
    current = finish

    const file = manifest[text]
    if (file && audio) {
      audio.src = `/audio/${file}`
      audio.onended = finish
      audio.onerror = () => speakWithBrowser(text, finish)
      audio.play().catch(() => speakWithBrowser(text, finish))
      return
    }
    speakWithBrowser(text, finish)
  })
}

function speakWithBrowser(text: string, finish: () => void) {
  if (!synth) return void setTimeout(finish, Math.max(1200, text.length * 110))
  if (!voice) pickVoice()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  if (voice) u.voice = voice
  // 신경망 목소리는 음높이를 조금만 올려도 기계음 없이 밝아진다. 기계음 목소리는 올리면 더 로봇 같아서 그대로 둔다.
  const neural = /natural|online|neural/i.test(voice?.name ?? '')
  u.rate = pref.cute ? 1.08 : 1.0
  u.pitch = pref.cute && neural ? 1.2 : 1.0
  u.onend = finish
  u.onerror = finish
  synth.speak(u)
}

export function stopSpeaking() {
  synth?.cancel()
  if (audio && !audio.paused) audio.pause()
  const f = current
  current = null
  f?.()
}
