import { useEffect, useState } from 'react'
import { OrbitArt } from '../components/Decor'
import { Robot, SpeechBubble } from '../components/Robot'
import { VoicePicker } from '../components/VoicePicker'

// F-01 S1 시작: 척척박사 등장, 자기소개 대사, 닉네임 입력, 시작 버튼
const LINES = [
  '안녕! 나는 뭐든지 다 아는 척척박사야.',
  '태양계라면 자신 있어. 아마도...?',
  '그런데 가끔 나도 모르게 거짓말을 해. 찾아낼 수 있겠어?',
]

export function StartScreen({ onStart, error }: { onStart: (name: string) => void; error: string }) {
  const [line, setLine] = useState(0)
  const [name, setName] = useState('')

  useEffect(() => {
    if (line >= LINES.length - 1) return
    const t = setTimeout(() => setLine((l) => l + 1), 2400)
    return () => clearTimeout(t)
  }, [line])

  const ready = name.trim().length > 0

  return (
    <div className="m-auto grid max-h-full w-full max-w-5xl grid-cols-1 items-center gap-4 overflow-y-auto px-1 pb-16 md:grid-cols-[1.1fr_1fr] md:gap-12 md:overflow-visible md:p-0">
      <div className="relative flex h-52 items-center justify-center md:h-[440px] max-md:[&>svg]:size-52">
        <OrbitArt size={420} />
        <div className="relative flex flex-col items-center gap-2 md:gap-5 max-md:[&>svg]:size-24">
          <div className="w-72">
            <SpeechBubble key={line} align="bottom">
              {LINES[line]}
            </SpeechBubble>
          </div>
          <Robot mood={line === LINES.length - 1 ? 'smug' : 'talk'} size={190} />
        </div>
      </div>

      <div className="flex flex-col">
        <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight md:text-[56px]">
          AI 거짓말
          <br className="hidden md:block" />{' '}
          <span className="text-brand">탐정</span>
        </h1>
        <p className="mt-5 text-xl leading-relaxed text-sub">
          척척박사가 하는 말 중에 거짓말이 숨어 있어.
          <br />
          교과서로 확인하고 찾아내 봐!
        </p>

        <form
          className="mt-5 flex flex-col gap-3 md:mt-10"
          onSubmit={(e) => {
            e.preventDefault()
            if (ready) onStart(name.trim())
          }}
        >
          <label className="text-base font-bold" htmlFor="nick">
            탐정 이름
          </label>
          <div className="flex gap-3">
            <input
              id="nick"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 10))}
              placeholder="이름을 적어 줘"
              className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-white px-5 py-4 text-2xl font-bold outline-none placeholder:text-mute focus:border-ink"
            />
            <button className="btn px-7 text-2xl" disabled={!ready}>
              시작
            </button>
          </div>
        </form>
        {error && <p className="mt-3 text-base font-bold text-lie">{error}</p>}
      </div>

      <VoicePicker />
    </div>
  )
}
