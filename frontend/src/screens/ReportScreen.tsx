import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { unitName } from '../lib/units'
import { LIE_TYPES, type LieType, type Report } from '../lib/types'

// F-10 S6 부모 리포트: 유형별 정답률, 확인 후 판단한 비율 (P1). 여러 날 추이(F-11)는 P2.
// 대시보드 타일 대신, 부모가 위에서 아래로 읽는 짧은 기록지 형태.
const TYPE_LABEL = (t: LieType | 'none') => (t === 'none' ? '거짓말 없는 라운드' : LIE_TYPES[t].name)

// 부모가 집에서 해 줄 수 있는 한마디 (가장 약한 유형 기준)
const PARENT_TIP: Record<LieType | 'none', string> = {
  L1: '"그 숫자, 어디서 확인할 수 있을까?" 하고 함께 찾아봐 주세요.',
  L2: '"누가 그랬다"는 말이 나오면, 그 사람이 정말 그렇게 말했는지 같이 확인해 보세요.',
  L3: '맞는 말 사이에 틀린 말이 섞일 수 있다는 걸, 문장을 나눠 읽으며 이야기해 주세요.',
  L4: '"확실해"라는 말투와 실제로 맞는지는 다르다는 걸 이야기해 주세요.',
  none: '무조건 의심하기보다, 확인해 보고 맞으면 믿어도 된다고 알려 주세요.',
}

const pct = (v: number | null) => (v === null ? '-' : `${Math.round(v * 100)}%`)

export function ReportScreen({ sessionId, unit, onBack }: { sessionId: string; unit: string; onBack: () => void }) {
  const [report, setReport] = useState<Report | null>(null)

  useEffect(() => {
    api.getReport(sessionId).then(setReport)
  }, [sessionId])

  if (!report) return <div className="m-auto text-lg font-bold text-sub">기록을 정리하고 있어요...</div>

  const checkedRatio = report.total_rounds ? report.checked_rounds / report.total_rounds : 0
  const seen = report.by_type.filter((t) => t.total > 0)
  const weakest = [...seen].sort((a, b) => a.correct / a.total - b.correct / b.total)[0]
  const allCorrect = seen.every((t) => t.correct === t.total)

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-auto pb-6">
      <header className="flex items-center gap-4 border-b-2 border-ink pb-4">
        <button className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-white text-sub" onClick={onBack} aria-label="결과로 돌아가기">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-2xl font-extrabold">{report.nickname}의 수사 기록</h1>
        <span className="ml-auto text-base font-bold text-sub">
          {new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}, {unitName(unit)} 단원 {report.total_rounds}라운드
        </span>
      </header>

      {/* 핵심: 판단 전에 확인했는가 */}
      <section className="py-8">
        <p className="text-[28px] leading-snug font-extrabold">
          {report.total_rounds}라운드 중 <span className="text-brand">{report.checked_rounds}라운드</span>에서
          <br />
          판단하기 전에 교과서를 확인했어요.
        </p>
        <div className="mt-5 flex gap-1.5" aria-label={`확인한 비율 ${pct(checkedRatio)}`}>
          {Array.from({ length: report.total_rounds }, (_, i) => (
            <span key={i} className={`h-3 flex-1 rounded-full ${i < report.checked_rounds ? 'bg-brand' : 'bg-line'}`} />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-10 text-lg">
          <div className="flex justify-between border-b-2 border-line py-3">
            <span className="text-sub">확인하고 판단했을 때 정답률</span>
            <b>{pct(report.accuracy_checked)}</b>
          </div>
          <div className="flex justify-between border-b-2 border-line py-3">
            <span className="text-sub">확인 없이 판단했을 때 정답률</span>
            <b>{pct(report.accuracy_unchecked)}</b>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-[1.25fr_1fr] gap-10">
        {/* 유형별 정답률 */}
        <div>
          <h2 className="text-lg font-extrabold">거짓말 유형별로 보면</h2>
          <p className="mb-5 text-base text-sub">실제 AI가 자주 하는 실수와 같은 네 가지 유형이에요.</p>
          <ul className="flex flex-col gap-4">
            {report.by_type.map((t) => {
              const rate = t.total ? t.correct / t.total : null
              return (
                <li key={t.type} className="grid grid-cols-[140px_1fr_88px] items-center gap-3" title={`${TYPE_LABEL(t.type)}: ${t.correct}/${t.total}`}>
                  <span className={`text-base font-bold ${t.total ? 'text-ink' : 'text-mute'}`}>{TYPE_LABEL(t.type)}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-line">
                    {rate !== null && <div className="h-full rounded-full bg-ink" style={{ width: `${rate * 100}%` }} />}
                  </div>
                  <span className="text-right text-base font-bold">
                    {t.total ? (
                      <>
                        {t.correct}/{t.total} <span className="font-normal text-sub">맞힘</span>
                      </>
                    ) : (
                      <span className="font-normal text-mute">안 나옴</span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        {/* 집에서 해 줄 한마디 */}
        <div className="rounded-3xl bg-star/25 p-6">
          <h2 className="text-lg font-extrabold">집에서 이렇게 이야기해 주세요</h2>
          {weakest && !allCorrect ? (
            <>
              <p className="mt-3 text-base text-sub">
                <b className="text-ink">{TYPE_LABEL(weakest.type)}</b> 유형을 가장 어려워했어요.
              </p>
              <p className="mt-3 text-lg leading-relaxed font-bold">{PARENT_TIP[weakest.type]}</p>
            </>
          ) : (
            <p className="mt-3 text-lg leading-relaxed font-bold">나온 유형을 모두 맞혔어요. 판단하기 전에 확인한 순간을 콕 집어 칭찬해 주세요.</p>
          )}
        </div>
      </section>
    </div>
  )
}
