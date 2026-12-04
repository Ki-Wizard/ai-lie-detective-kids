import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createServer } from 'vite'

test('서버에서 라운드를 받지 못해도 선택한 학년으로 다섯 문제를 배정한다', async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false },
    define: { 'import.meta.env.VITE_USE_API': JSON.stringify('true') },
  })
  t.after(() => vite.close())
  const { api } = await vite.ssrLoadModule('/src/lib/api.ts')
  const bank = JSON.parse(await readFile(new URL('../public/rounds.json', import.meta.url), 'utf8'))
  const expected = {
    lower: ['easy', 'easy', 'easy', 'normal', 'normal'],
    middle: ['easy', 'easy', 'normal', 'normal', 'hard'],
    upper: ['easy', 'normal', 'normal', 'hard', 'hard'],
  }
  const starts = []
  t.mock.method(console, 'warn', () => {})
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = new URL(url, 'http://localhost').pathname
    if (path === '/api/sessions') {
      starts.push(JSON.parse(init.body))
      return Response.json({ session_id: crypto.randomUUID() })
    }
    if (path === '/rounds.json') return Response.json(bank)
    if (path === '/api/rounds') return new Response(null, { status: 503 })
    throw new Error('Unexpected path ' + path)
  })
  for (const [band, difficulty] of Object.entries(expected)) {
    const { session_id } = await api.createSession('별이', band)
    const rounds = await api.getRounds(session_id)
    assert.equal(starts.at(-1).grade_band, band)
    assert.deepEqual(rounds.map((round) => round.difficulty), difficulty)
    assert.equal(new Set(rounds.map((round) => round.round_id)).size, 5)
    assert.equal(rounds.filter((round) => round.lie_index === null).length, 1)
    assert.deepEqual(await api.getRounds(session_id), rounds)
  }
})

test('서버 영수증 이후 연결이 끊겨도 같은 세션에서 점수와 리포트를 이어간다', async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false },
    define: {
      'import.meta.env.VITE_USE_API': JSON.stringify('true'),
      'import.meta.env.VITE_API_ORIGIN': JSON.stringify('https://api.example.test/'),
    },
  })
  t.after(() => vite.close())
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  })
  t.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else delete globalThis.localStorage
  })
  const { api } = await vite.ssrLoadModule('/src/lib/api.ts')
  const bank = JSON.parse(await readFile(new URL('../../backend/data/rounds.sample.json', import.meta.url), 'utf8'))
  const first = bank.find((round) => round.difficulty === 'easy')
  const second = bank.find((round) => round.lie_index === null)
  const answer = (round) => ({
    round_id: round.round_id, selected_index: round.lie_index, checked_source: true,
    reason_id: round.reason_options.find((card) => card.correct)?.id ?? null, elapsed_ms: 1000,
  })
  const receipt = {
    round_id: first.round_id, is_correct: true, reason_correct: true,
    points: { base: 10, check: 5, reason: 5 }, round_score: 20, total_score: 20,
  }
  const sid = '00000000-0000-4000-9000-000000000001'
  const requests = []
  let connected = true
  const fallbackWarning = t.mock.method(console, 'warn', () => {})
  t.mock.method(globalThis, 'fetch', async (url) => {
    const path = new URL(url, 'http://localhost')
    requests.push(path)
    if (!connected) throw new TypeError('network unavailable')
    if (path.pathname === '/api/sessions') return Response.json({ session_id: sid })
    if (path.pathname === '/api/rounds') return Response.json([first, second])
    if (path.pathname.endsWith('/answers')) return Response.json(receipt)
    throw new Error('Unexpected request ' + path.href)
  })

  const created = await api.createSession('은하')
  await api.getRounds(created.session_id, 'solar', 5)
  assert.equal(requests[1].searchParams.get('session_id'), sid)
  assert.deepEqual(await api.submitAnswer(sid, first, answer(first)), receipt)
  connected = false
  const local = await api.submitAnswer(sid, second, answer(second))
  assert.equal(local.total_score, 35)
  assert.equal(local.points.reason, 0)
  assert.equal((await api.submitAnswer(sid, second, answer(second))).total_score, 35)

  connected = true
  const report = await api.getReport(sid)
  assert.equal(report.nickname, '은하')
  assert.equal(report.total_rounds, 2)
  assert.equal(report.correct_rounds, 2)
  assert.equal(report.checked_rounds, 2)
  assert.equal(JSON.parse(storage.get('lie-detective:session:' + sid)).answers.length, 2)
  assert.deepEqual(report.by_type.at(-1), { type: 'none', total: 1, correct: 1 })
  assert.equal(requests.length, 4)
  assert.equal(fallbackWarning.mock.callCount(), 1)
  await api.createSession('새 탐정')
  assert.equal(requests.at(-1).pathname, '/api/sessions')
  assert.ok(requests.every((request) => request.origin === 'https://api.example.test'))
})
