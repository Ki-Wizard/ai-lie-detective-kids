import { useState } from 'react'
import { SkyBackdrop } from './components/Decor'
import { TravelScreen, confidenceOf, streakOf } from './components/Game'
import { api } from './lib/api'
import { unlockTts } from './lib/tts'
import { unlockSfx } from './lib/sfx'
import type { AnswerInput, AnswerResult, Round, Level } from './lib/types'
import { StartScreen } from './screens/StartScreen'
import { RoundScreen } from './screens/RoundScreen'
import { RevealScreen } from './screens/RevealScreen'
import { ResultScreen } from './screens/ResultScreen'
import { ReportScreen } from './screens/ReportScreen'
import { UnitScreen } from './screens/UnitScreen'

// URL 라우터 대신 상태 기반 화면 전환.
// S3 → S4(정답 공개)를 건너뛸 수 있는 경로 자체가 없도록 하기 위함 (명세: S4는 절대 생략 불가).
type Phase = 'start' | 'units' | 'loading' | 'travel' | 'round' | 'reveal' | 'result' | 'report'

export interface RoundRecord {
  round: Round
  input: AnswerInput
  result: AnswerResult
}

const LEVEL_KEY = 'lie-detective:level'

export default function App() {
  const [phase, setPhase] = useState<Phase>('start')
  const [nickname, setNickname] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [rounds, setRounds] = useState<Round[]>([])
  const [idx, setIdx] = useState(0)
  const [unit, setUnit] = useState('solar')
  const [records, setRecords] = useState<RoundRecord[]>([])
  const [error, setError] = useState('')
  const [level, setLevel] = useState<Level | null>(() => (localStorage.getItem(LEVEL_KEY) as Level | null) ?? null)

  function start(name: string) {
    unlockTts() // 탭 이벤트 안에서 호출해야 iPad에서 TTS가 풀린다
    unlockSfx()
    setNickname(name)
    setError('')
    setPhase('units')
  }

  async function pickUnit(unit: string) {
    unlockTts()
    setPhase('loading')
    try {
      const lv = level ?? 'high'
      const { session_id } = await api.createSession(nickname, lv, unit)
      const rs = await api.getRounds(session_id, unit, 5, lv)
      setSessionId(session_id)
      setUnit(unit)
      setRounds(rs)
      setIdx(0)
      setRecords([])
      setPhase('travel')
    } catch (e) {
      console.error(e)
      setError('라운드를 불러오지 못했어요. 다시 눌러 주세요.')
      setPhase('start')
    }
  }

  async function answer(input: AnswerInput) {
    const round = rounds[idx]
    const result = await api.submitAnswer(sessionId, round, input)
    setRecords((rs) => rs.some((r) => r.round.round_id === round.round_id) ? rs : [...rs, { round, input, result }])
    setPhase('reveal')
  }

  function next() {
    if (idx + 1 >= rounds.length) setPhase('result')
    else {
      setIdx(idx + 1)
      setPhase('travel')
    }
  }

  const total = records.reduce((t, r) => t + r.result.round_score, 0)
  const confidence = confidenceOf(records)

  return (
    <div className="relative h-full">
      <SkyBackdrop />
      <div className="relative z-10 mx-auto flex h-full max-w-[1280px] flex-col p-6">
        {phase === 'start' && <StartScreen onStart={start} error={error} initialName={nickname} />}
        {phase === 'units' && <UnitScreen nickname={nickname} level={level} onLevel={(lv) => { setLevel(lv); localStorage.setItem(LEVEL_KEY, lv) }} onPick={pickUnit} />}
        {phase === 'loading' && (
          <div className="m-auto text-xl font-semibold text-sub">척척박사가 준비하고 있어요...</div>
        )}
        {phase === 'travel' && <TravelScreen key={idx} index={idx} confidence={confidence} onDone={() => setPhase('round')} />}
        {phase === 'round' && (
          <RoundScreen key={rounds[idx].round_id} round={rounds[idx]} index={idx} count={rounds.length} score={total} confidence={confidence} onAnswer={answer} />
        )}
        {phase === 'reveal' && (
          <RevealScreen record={records[records.length - 1]} isLast={idx + 1 >= rounds.length} total={total} confidence={confidence} streak={streakOf(records)} onNext={next} />
        )}
        {phase === 'result' && (
          <ResultScreen nickname={nickname} records={records} onRestart={() => setPhase('units')} onHome={() => setPhase('start')} onReport={() => setPhase('report')} />
        )}
        {phase === 'report' && <ReportScreen sessionId={sessionId} unit={unit} onBack={() => setPhase('result')} />}
      </div>
    </div>
  )
}
