import { isMuted } from './tts'

// 효과음: 파일 없이 Web Audio로 합성. 소리 끄기 버튼(isMuted)을 함께 따른다.
let ctx: AudioContext | null = null
const ac = () => (ctx ??= new AudioContext())

// 시작 버튼 탭에서 호출해 iPad/Safari 오디오 잠금을 푼다
export function unlockSfx() {
  try {
    ac().resume()
  } catch {
    /* 오디오 미지원 */
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
  const c = ac()
  const t = c.currentTime + start
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

// 짧은 잡음: 우주선 출발 "슝"
function noise(start: number, dur: number, from: number, to: number, vol = 0.12) {
  const c = ac()
  const t = c.currentTime + start
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 1.2
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t)
}

const play = (fn: () => void) => {
  if (isMuted()) return
  try {
    fn()
  } catch {
    /* 오디오 미지원 */
  }
}

export const sfx = {
  tap: () => play(() => tone(660, 0, 0.08, 'triangle', 0.12, 880)),
  stamp: () => play(() => { tone(180, 0, 0.18, 'square', 0.12, 90); tone(520, 0.02, 0.12, 'triangle', 0.1) }),
  correct: () => play(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.16))),
  wrong: () => play(() => { tone(330, 0, 0.18, 'sine', 0.14, 260); tone(262, 0.16, 0.28, 'sine', 0.14, 200) }),
  badge: () => play(() => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.3 + i * 0.06, 0.18, 'sine', 0.1))),
  whoosh: () => play(() => noise(0, 0.9, 300, 2400, 0.14)),
  hit: () => play(() => { tone(140, 0, 0.22, 'square', 0.14, 60); noise(0, 0.18, 1800, 400, 0.1) }),
  combo: () => play(() => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15 + i * 0.05, 0.12, 'square', 0.07))),
  coin: () => play(() => { tone(1319, 0, 0.08, 'square', 0.06); tone(1760, 0.06, 0.16, 'square', 0.06) }),
  fanfare: () => play(() => [523, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, i === 4 ? 0.5 : 0.14, 'triangle', 0.16))),
}
