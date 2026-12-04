import { Play, Settings2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getVoicePref, koreanVoices, setVoicePref, speak, unlockTts } from '../lib/tts'

// 목소리 고르기 (데모 준비용). Edge에서 열면 신경망 목소리가 여러 개 보인다.
const SAMPLE = '안녕! 나는 척척박사야. 내 거짓말을 찾아 볼래?'

export function VoicePicker() {
  const [open, setOpen] = useState(false)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [pref, setPref] = useState(getVoicePref())

  useEffect(() => {
    const load = () => setVoices(koreanVoices())
    load()
    speechSynthesis?.addEventListener?.('voiceschanged', load)
    return () => speechSynthesis?.removeEventListener?.('voiceschanged', load)
  }, [])

  function update(p: Partial<typeof pref>) {
    setVoicePref(p)
    setPref(getVoicePref())
  }

  if (!open)
    return (
      <button
        className="fixed right-6 bottom-6 z-30 flex items-center gap-1.5 rounded-full border-2 border-line bg-white px-4 py-2 text-sm font-bold text-sub"
        onClick={() => setOpen(true)}
      >
        <Settings2 size={16} />
        목소리 바꾸기
      </button>
    )

  return (
    <div className="card rise fixed right-6 bottom-6 z-30 flex w-80 flex-col gap-3 p-4 shadow-xl">
      <div className="flex items-center justify-between">
        <span className="font-extrabold">척척박사 목소리</span>
        <button className="text-sub" onClick={() => setOpen(false)} aria-label="닫기">
          <X size={18} />
        </button>
      </div>
      {voices.length === 0 ? (
        <p className="text-sm text-sub">한국어 목소리를 찾지 못했어요.</p>
      ) : (
        <select
          className="rounded-xl border-2 border-line bg-white px-3 py-2 text-base font-bold outline-none focus:border-brand"
          value={pref.name ?? ''}
          onChange={(e) => update({ name: e.target.value || null })}
        >
          <option value="">자동 선택</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name.replace(/^Microsoft /, '').replace(/ - Korean.*$/, '')}
            </option>
          ))}
        </select>
      )}
      <label className="flex items-center gap-2 text-base font-bold">
        <input type="checkbox" className="h-5 w-5 accent-brand" checked={pref.cute} onChange={(e) => update({ cute: e.target.checked })} />
        귀엽게 (조금 높고 빠르게)
      </label>
      {!voices.some((v) => /natural|online|neural/i.test(v.name)) && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm leading-snug text-sub">
          지금 브라우저에는 기계음 목소리만 있어요. Microsoft Edge로 열면 자연스러운 목소리를 고를 수 있어요.
        </p>
      )}
      <button
        className="btn btn-soft min-h-0 py-2.5 text-base"
        onClick={() => {
          unlockTts()
          speak(SAMPLE)
        }}
      >
        <Play size={18} />
        들어 보기
      </button>
    </div>
  )
}
