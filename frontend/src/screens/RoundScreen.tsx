import { BookOpen, Check, Paperclip, RotateCcw, Search, Star, Volume2, VolumeX, X } from 'lucide-react'
import { sfx } from '../lib/sfx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EvidenceCard } from '../components/EvidenceCard'
import { Flash } from '../components/Flash'
import { Robot, SpeechBubble } from '../components/Robot'
import { GRADE_PROFILES, type GradeBand } from '../lib/gradeBands'
import { needsReason } from '../lib/scoring'
import { buildTextbookPage } from '../lib/textbook'
import { isMuted, setMuted, speak, stopSpeaking } from '../lib/tts'
import type { AnswerInput, Round } from '../lib/types'

// S3 라운드: F-03 문장 카드+TTS, F-04 교과서 확인, F-05 판정, F-06 이유(증거 카드), F-07 진행/점수
// 추가 기능 1) 읽는 도중 문장을 탭하면 "잠깐!" 끼어들기
// 추가 기능 2) 이유 선택지를 증거 카드로 바꿔 거짓말 문장 위로 끌어다 놓기
type Step = 'listen' | 'judge' | 'reason' | 'submitting'
type Pick = { kind: 'sentence'; idx: number } | { kind: 'none' } | null

const DIFF_LABEL = { easy: '쉬움', normal: '보통', hard: '어려움' } as const
const DIFF_STARS = { easy: 1, normal: 2, hard: 3 } as const

interface Props {
  round: Round
  gradeBand: GradeBand
  index: number
  count: number
  score: number
  onAnswer: (a: AnswerInput) => Promise<void>
}

export function RoundScreen({ round, gradeBand, index, count, score, onAnswer }: Props) {
  const [step, setStep] = useState<Step>('listen')
  const [shown, setShown] = useState(0)
  const [speaking, setSpeaking] = useState(-1)
  const [pick, setPick] = useState<Pick>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [checked, setChecked] = useState(false)
  const [muted, setMutedState] = useState(isMuted())
  const [flash, setFlash] = useState<'objection' | 'evidence' | null>(null)
  const [objected, setObjected] = useState(false)
  const [overTarget, setOverTarget] = useState(false)
  const startedAt = useRef(Date.now())
  const elapsed = useRef(0)
  const playId = useRef(0)
  const lieCardRef = useRef<HTMLDivElement>(null)

  const reasons = useMemo(() => [...round.reason_options].sort(() => Math.random() - 0.5), [round])
  const profile = GRADE_PROFILES[gradeBand]
  const textbook = useMemo(() => buildTextbookPage(round.source_refs, profile.extraFacts), [round, profile])
  const lieSentence = round.sentences.find((s) => s.idx === round.lie_index)

  // 문장을 하나씩 등장시키며 읽어준다
  async function play(fromStart: boolean) {
    const id = ++playId.current
    if (fromStart) setShown(0)
    for (let i = 0; i < round.sentences.length; i++) {
      if (playId.current !== id) return
      setShown((s) => Math.max(s, i + 1))
      setSpeaking(i)
      await speak(round.sentences[i].text)
    }
    if (playId.current !== id) return
    setSpeaking(-1)
    setStep((s) => (s === 'listen' ? 'judge' : s))
  }

  useEffect(() => {
    play(true)
    return () => {
      playId.current++
      stopSpeaking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function stopPlaying() {
    playId.current++
    stopSpeaking()
    setSpeaking(-1)
  }

  function showFlash(kind: 'objection' | 'evidence') {
    setFlash(kind)
    sfx.stamp()
    setTimeout(() => setFlash(null), 1000)
  }

  function skipListening() {
    stopPlaying()
    setShown(round.sentences.length)
    setStep('judge')
  }

  // 1) "잠깐!" 끼어들기: 읽는 도중 문장을 탭하면 낭독을 멈추고 그 문장을 고른다.
  // 바로 제출하지 않고 판정 단계로 넘겨서 교과서를 확인할 기회를 준다.
  function objection(idx: number) {
    stopPlaying()
    setShown(round.sentences.length)
    setPick({ kind: 'sentence', idx })
    setObjected(true)
    setStep('judge')
    showFlash('objection')
  }

  function onCardTap(idx: number) {
    if (step === 'listen') return objection(idx)
    if (step !== 'judge') return
    const selected = pick?.kind === 'sentence' && pick.idx === idx
    sfx.tap()
    setPick(selected ? null : { kind: 'sentence', idx })
  }

  function openPanel() {
    setPanelOpen(true)
    if (step === 'listen' || step === 'judge') setChecked(true) // "판정 전에" 열었는지만 기록
  }

  async function submit(selected_index: number | null, reason_id: string | null) {
    setStep('submitting')
    setPanelOpen(false)
    stopSpeaking()
    await onAnswer({
      round_id: round.round_id,
      selected_index,
      checked_source: checked,
      reason_id,
      elapsed_ms: elapsed.current,
    })
  }

  function confirmPick() {
    if (!pick) return
    elapsed.current = Date.now() - startedAt.current
    const selected = pick.kind === 'none' ? null : pick.idx
    stopPlaying()
    if (needsReason(round, selected)) setStep('reason')
    else submit(selected, null)
  }

  // 2) 증거 카드를 거짓말 문장 위에 놓으면 "증거 제출!" 후 제출
  function presentEvidence(reasonId: string) {
    if (step !== 'reason') return
    setStep('submitting')
    showFlash('evidence')
    setTimeout(() => submit(round.lie_index, reasonId), 1000)
  }

  const bubble =
    step === 'listen' ? '내 설명 잘 들어 봐. 전부 다 맞는 말이야!'
    : step === 'judge' && objected && pick?.kind === 'sentence' ? '앗, 잠깐만! 그게 거짓말이라고? 교과서는 확인해 봤어?'
    : step === 'judge' ? (pick ? '정말 그거라고 생각해?' : '거짓말을 찾았어? 하나도 없을 수도 있어.')
    : '헉, 들킨 건가? 증거를 보여 줘!'

  const hint =
    step === 'listen' ? '거짓말이 들리면 그 문장을 바로 눌러!'
    : step === 'judge' ? '거짓말 문장을 골라 봐. 없으면 "거짓말 없음"!'
    : '맞는 증거를 거짓말 문장 위로 끌어다 놔!'

  return (
    <div className="flex h-full flex-col gap-3 sm:gap-5">
      {/* 상단 바: 진행, 난이도, 점수 */}
      <header className="flex flex-wrap items-center gap-2 sm:gap-5">
        {/* 진행: 라운드마다 행성 하나. 끝낸 라운드는 별이 켜진다 */}
        <div className="flex w-full items-center gap-1 sm:w-auto sm:gap-2">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="flex items-center gap-2">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-extrabold ${
                  i < index ? 'bg-star text-white shadow-[0_3px_0_var(--color-star-dark)]'
                  : i === index ? 'planet-pulse border-[3px] border-brand bg-white text-brand'
                  : 'border-2 border-line bg-white text-mute'
                }`}
              >
                {i < index ? <Star size={18} className="fill-white" /> : i + 1}
              </span>
              {i < count - 1 && <span className={`h-1 w-2 rounded-full sm:w-5 ${i < index ? 'bg-star' : 'bg-line'}`} />}
            </span>
          ))}
        </div>
        <span className="flex items-center gap-0.5 whitespace-nowrap text-base font-bold text-sub sm:ml-3">
          {profile.label} · {DIFF_LABEL[round.difficulty]}
          <span className="ml-1" />
          {[0, 1, 2].map((n) => (
            <Star key={n} size={15} className={n < DIFF_STARS[round.difficulty] ? 'fill-star text-star' : 'text-line'} />
          ))}
        </span>
        <span className="ml-auto flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xl font-extrabold shadow-[0_3px_0_var(--color-line)]">
          <Star size={22} className="fill-star text-star" />
          <span key={score} className="score-pop">{score}</span>
        </span>
        <button
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-line bg-white text-sub"
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
          aria-label="소리 켜기/끄기"
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pb-1 md:flex-row md:gap-8 md:px-0">
        {/* 왼쪽: 로봇 */}
        <aside className="flex shrink-0 flex-row-reverse items-center justify-end gap-3 md:w-64 md:flex-col md:justify-center md:gap-5 max-md:[&>svg]:size-12">
          <div className="md:min-h-[96px] md:w-full">
            <SpeechBubble key={bubble} align="bottom">
              {bubble}
            </SpeechBubble>
          </div>
          <Robot mood={step === 'reason' || step === 'submitting' || objected ? 'caught' : 'smug'} talking={speaking >= 0} size={170} />
        </aside>

        {/* 가운데: 문장 카드 또는 증거 제출. 카드가 추가될 때 위 카드가 밀리지 않도록 위에서부터 쌓는다 */}
        <section className="flex flex-col justify-start gap-3 pt-2 md:flex-1">
          <p className="mb-1 text-lg font-bold text-sub">{hint}</p>

          {step === 'listen' || step === 'judge' ? (
            round.sentences.slice(0, shown).map((s) => {
              const selected = pick?.kind === 'sentence' && pick.idx === s.idx
              const reading = speaking === s.idx
              return (
                <button
                  key={s.idx}
                  onClick={() => onCardTap(s.idx)}
                  className={`rise card flex cursor-pointer items-center gap-3 px-4 py-3 text-left text-lg leading-snug font-bold transition active:translate-y-0.5 md:gap-4 md:px-6 md:py-6 md:text-2xl
                    ${selected ? 'border-lie bg-lie-soft shadow-[0_3px_0_var(--color-lie)]' : reading ? 'border-brand shadow-[0_3px_0_var(--color-brand)]' : 'shadow-[0_3px_0_var(--color-line)]'}`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-extrabold ${
                      selected ? 'bg-lie text-white' : reading ? 'bg-brand text-white' : 'bg-bg text-sub'
                    }`}
                  >
                    {selected ? <Search size={18} strokeWidth={3} /> : s.idx + 1}
                  </span>
                  <span className="flex-1">{s.text}</span>
                  {reading && (
                    <span className="wave flex items-center gap-[3px] text-brand">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                </button>
              )
            })
          ) : (
            <div className="flex flex-col gap-4">
              {/* 증거를 받는 거짓말 문장 카드 */}
              <div
                ref={lieCardRef}
                className={`rounded-2xl border-2 border-dashed px-6 py-6 text-xl font-semibold transition ${
                  overTarget ? 'scale-[1.02] border-brand bg-brand-soft' : 'target-pulse border-lie bg-lie-soft'
                }`}
              >
                <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-lie">
                  <Search size={16} strokeWidth={3} />
                  거짓말 문장
                </div>
                {lieSentence?.text}
              </div>
              <div className="mt-2 flex items-center gap-2 text-sm font-bold text-sub">
                <Paperclip size={16} />
                증거 카드를 끌어 올리거나 눌러 봐
              </div>
              {reasons.map((r) => (
                <EvidenceCard
                  key={r.id}
                  text={r.text}
                  disabled={step !== 'reason'}
                  targetRef={lieCardRef}
                  onHover={setOverTarget}
                  onDrop={() => presentEvidence(r.id)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* 하단 행동 바 */}
      {(step === 'listen' || step === 'judge') && (
        <footer className="round-actions flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <button className={`btn btn-line ${checked ? 'is-on' : ''}`} onClick={openPanel}>
            <BookOpen size={22} />
            교과서 보기
            {checked && <Check size={18} strokeWidth={3} />}
          </button>
          {step === 'listen' ? (
            <button className="btn btn-line" onClick={skipListening}>
              바로 다 보기
            </button>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                className="btn btn-line"
                onClick={() => {
                  setObjected(false)
                  play(true)
                }}
                aria-label="다시 듣기"
              >
                <RotateCcw size={20} />
              </button>
              <button className={`btn btn-line ${pick?.kind === 'none' ? 'is-on' : ''}`} onClick={() => setPick(pick?.kind === 'none' ? null : { kind: 'none' })}>
                거짓말 없음!
              </button>
              <button className={`btn min-w-[200px] ${pick?.kind === 'none' ? '' : 'btn-lie'}`} disabled={!pick} onClick={confirmPick}>
                {pick?.kind === 'none' ? '이걸로 할래!' : '이게 거짓말!'}
              </button>
            </div>
          )}
        </footer>
      )}

      {/* F-04 교과서 확인 패널: 펼친 교과서 한 쪽처럼 */}
      {panelOpen && (
        <div className="fixed inset-0 z-10 flex justify-end bg-ink/30" onClick={() => setPanelOpen(false)}>
          <div className="rise flex h-full w-[460px] flex-col bg-[#fffdf8] shadow-[-6px_0_0_rgba(31,36,48,0.08)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-8 py-4 text-sm font-bold text-sub">
              <span>과학 · 태양계와 별</span>
              <button className="flex h-10 w-10 items-center justify-center rounded-full text-sub hover:bg-bg" onClick={() => setPanelOpen(false)} aria-label="닫기">
                <X size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-auto px-8 pt-6">
              <h2 className="text-[26px] font-extrabold">태양계와 별</h2>
              <p className="mt-1 text-base text-sub">
                {profile.extraFacts === 0 ? '한 문장씩 읽고 척척박사의 말과 비교해 봐.' : '여러 문장 중에서 척척박사의 말을 확인할 단서를 찾아봐.'}
              </p>
              <div className="mt-5 flex flex-col gap-4 text-xl leading-[1.9]">
                {textbook.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </div>
            <div className="px-8 pt-4 pb-8">
              <button className="btn w-full" onClick={() => setPanelOpen(false)}>
                다 읽었어!
              </button>
            </div>
          </div>
        </div>
      )}

      {flash === 'objection' && <Flash key="o" text="잠깐!" tone="lie" tilt={-9} />}
      {flash === 'evidence' && <Flash key="e" text="증거 제출!" tone="brand" tilt={6} />}
    </div>
  )
}
