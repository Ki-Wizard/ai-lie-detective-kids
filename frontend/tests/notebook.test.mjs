import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('이유 오답을 따로 알려 주고 판정이나 이유를 틀린 라운드만 수첩에 넣는다', async (t) => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } })
  t.after(() => vite.close())
  const { ReviewNotebook } = await vite.ssrLoadModule('/src/components/ReviewNotebook.tsx')
  const { RevealScreen } = await vite.ssrLoadModule('/src/screens/RevealScreen.tsx')
  const { scoreAnswer } = await vite.ssrLoadModule('/src/lib/scoring.ts')
  const bank = JSON.parse(await readFile(new URL('../public/rounds.low.json', import.meta.url), 'utf8'))
  const [planets, orbit, size] = bank
  const truths = bank.filter((round) => round.lie_index === null)

  function answer(round, selected_index, reason_id = null) {
    const input = { round_id: round.round_id, selected_index, reason_id, checked_source: false, elapsed_ms: 1000 }
    const grade = scoreAnswer(round, input)
    return { round, input, result: { ...grade, round_id: round.round_id, total_score: grade.round_score } }
  }
  const picked = planets.reason_options.find((option) => !option.correct)
  const correct = planets.reason_options.find((option) => option.correct)
  const partial = answer(planets, planets.lie_index, picked.id)
  const reveal = renderToStaticMarkup(createElement(RevealScreen, {
    record: partial, isLast: false, total: partial.result.round_score, confidence: 80, streak: 1, onNext() {},
  }))
  assert.match(reveal, /문장 정답/)
  assert.doesNotMatch(reveal, />\s*정답!\s*</)
  assert.ok(reveal.includes(picked.text) && reveal.includes(correct.text))

  const complete = answer(size, size.lie_index, size.reason_options.find((option) => option.correct).id)
  const allTrue = answer(truths[0], null)
  const records = [complete, partial, answer(orbit, null), answer(truths[1], 0), allTrue]
  const notebook = renderToStaticMarkup(createElement(ReviewNotebook, { records }))
  assert.equal((notebook.match(/<details\b/g) ?? []).length, 3)
  assert.match(notebook, /2라운드/)
  assert.match(notebook, /3라운드/)
  assert.match(notebook, /4라운드/)
  assert.doesNotMatch(notebook, /[15]라운드/)
  assert.ok(notebook.includes(picked.text) && notebook.includes(correct.text))
  assert.ok(notebook.includes(orbit.correct_text) && notebook.includes(truths[1].explanation))
  assert.equal((notebook.match(/증거 카드 풀이/g) ?? []).length, 1)
  const perfect = renderToStaticMarkup(createElement(ReviewNotebook, { records: [complete, allTrue] }))
  assert.doesNotMatch(perfect, /<details\b/)
  assert.match(perfect, /문장과 이유를 모두 맞혔어/)
})
