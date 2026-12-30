import { readTokens } from './metrics.mjs'

export async function openCalculator(page, mode) {
  await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: '' } }))
  await page.goto('/try?mode=' + mode)
  await page.waitForFunction(() => {
    const failure = document.querySelector('.board-state [role="alert"]')
    if (failure) throw Error(failure.textContent)
    return Boolean(window.__aiggb?.getApi())
  }, null, { timeout: mode === 'cas' ? 9 * 60_000 : 120000 })
}

export async function runCase(page, fixture, arm, model, thinking = false) {
  const usage = []
  const path = '**/llm/chat/completions'
  const track = async route => {
    // Retain the SSE usage trailer even when the SDK closes the stream after a tool call.
    const item = { status: 0 }
    usage.push(item)
    try {
      const response = await route.fetch({ maxRedirects: 0, timeout: 120000 })
      item.status = response.status()
      Object.assign(item, readTokens(await response.text()))
      await route.fulfill({ response })
    } catch {
      await route.abort().catch(() => {})
    }
  }
  if (arm !== 'reference') await page.route(path, track)
  let result
  try {
    result = await page.evaluate(async ({ fixture, arm, model, thinking }) => {
      const board = await import('/src/board.ts')
      const { runTurn } = await import('/src/chat.ts')
      const { gradeCase } = await import('/tests/eval/grade.mjs')
      board.resetBoard()
      const reports = []
      const retries = []
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 120000)
      const angleUnit = fixture.angleUnit || 'degree'
      let error = ''
      let answer = ''
      let stopped = false
      let steps = []
      let toolBatches = 0
      const started = performance.now()
      try {
        if (arm === 'reference') {
          reports.push(board.executeCommands(fixture.commands, fixture.mode, { angleUnit, enforceAngle: true }))
          toolBatches++
        } else {
          answer = await runTurn({
            mode: fixture.mode, angleUnit, model, thinking,
            messages: [{ role: 'user', content: fixture.prompt }],
            signal: controller.signal,
            onText() {},
            onActivity(activity) {
              steps = activity.steps
              if (activity.phase !== 'retrying') return
              retries.push(reports.length)
              if (arm === 'control') {
                stopped = true
                controller.abort()
              }
            },
            onReport(report, batchIndex) {
              // An explicit undo updates an existing batch; it is not a new execution.
              const undo = batchIndex < toolBatches
              if (!undo) toolBatches++
              reports.push({ ...report, batchIndex, undo })
            },
          })
        }
      } catch (reason) {
        if (!stopped) error = controller.signal.aborted ? 'timeout' : String(reason).slice(0, 300)
      } finally {
        clearTimeout(timeout)
      }
      const durationMs = Math.round(performance.now() - started)
      const score = gradeCase(fixture, { reports, error, retries }, board)
      return {
        id: fixture.id, mode: fixture.mode, arm, model, thinking, error, durationMs, toolBatches,
        retries, stopped, steps, answer, answerLen: answer.length, reports, ...score,
      }
    }, { fixture, arm, model, thinking })
  } finally {
    if (arm !== 'reference') await page.unroute(path, track)
  }

  return { ...result, usage }
}
