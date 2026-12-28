// FROZEN LIVE EVAL SPEC — DO NOT MODIFY DURING EVOLUTIONARY ITERATION ROUNDS.
// Opt-in via LIVE_GEOGEBRA=1 (reference commands on real GeoGebra 5.4) or LIVE_LLM=1 (real LLM + real GeoGebra).

import { test, expect } from '@playwright/test'
import { mkdir, appendFile } from 'node:fs/promises'
import { hardMathCases } from '../eval/hard-math-cases.mjs'

const live = process.env.LIVE_LLM === '1'
const enabled = live || process.env.LIVE_GEOGEBRA === '1'
const labels = { geometry: '几何', '3d': '3D', probability: '概率', scientific: '计算器', graphing: '绘图', cas: 'CAS' }

for (const mode of Object.keys(labels)) {
  const modeCases = hardMathCases.filter(item => item.mode === mode)
  if (!modeCases.length) continue
  test.describe(`${mode} hard math live eval`, () => {
    test.skip(!enabled, 'Opt in with LIVE_GEOGEBRA=1 or LIVE_LLM=1')
    let page, context, model
    test.beforeAll(async ({ browser }) => {
      test.setTimeout(180000)
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      page = await context.newPage()
      await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: '' } }))
      await page.goto('/try')
      if (mode !== 'geometry') await page.getByRole('button', { name: labels[mode], exact: true }).click()
      await expect(page.locator('.conversation textarea')).toBeEnabled({ timeout: 120000 })
      await expect(page.locator('#composer-board-status')).toHaveCount(0, { timeout: 120000 })
      model = (await (await page.request.get('/api/status')).json()).model
      if (live) expect(model).toBeTruthy()
    })
    test.afterAll(async () => { await context?.close() })

    for (const fixture of modeCases) {
      test(fixture.id + ': ' + fixture.prompt, async ({}, testInfo) => {
        test.setTimeout(180000)
        const result = await page.evaluate(async ({ fixture, live, model }) => {
          const board = await import('/src/board.ts')
          const { runTurn } = await import('/src/chat.ts')
          board.resetBoard()
          const reports = []
          const steps = []
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), 120000)
          const started = Date.now()
          let error = ''
          let answer = ''
          try {
            if (live) {
              answer = await runTurn({
                mode: fixture.mode,
                angleUnit: fixture.angleUnit || 'degree',
                model,
                thinking: false,
                messages: [{ role: 'user', content: fixture.prompt }],
                signal: controller.signal,
                onText() {},
                onFinish(meta) { steps.push(...(meta.steps || [])) },
                onReport(report) { reports.push(report) },
              })
            } else {
              reports.push(board.executeCommands(fixture.commands, fixture.mode, { angleUnit: fixture.angleUnit || 'degree', enforceAngle: true }))
            }
          } catch (reason) {
            error = String(reason)
          } finally {
            clearTimeout(timeout)
          }
          const durationMs = Date.now() - started
          const api = board.getApi()
          const values = Object.fromEntries(Object.keys(fixture.values || {}).map(name => [name, api.getValue(name)]))
          const points = Object.fromEntries(Object.entries(fixture.points || {}).map(([name, coordinates]) => [
            name,
            [api.getXcoord(name), api.getYcoord(name), ...(coordinates.length === 3 ? [api.getZcoord(name)] : [])],
          ]))
          let restoredValues = []
          if (fixture.mode === 'cas' && !error && reports.length) {
            const createdLabels = reports.flatMap(report => report.results.flatMap(item => item.labels))
            const xml = board.captureBoard()
            board.resetBoard()
            board.restoreBoard(xml)
            restoredValues = createdLabels.map(name => api.getValueString(name))
          }
          return { id: fixture.id, mode: fixture.mode, model, error, durationMs, toolBatches: reports.length, steps, answerLen: answer.length, reports, values, points, restoredValues }
        }, { fixture, live, model })

        const final = result.reports.at(-1)
        let valid = !result.error && !!final && final.results.every(item => item.status === 'ok')
        for (const [name, expected] of Object.entries(fixture.values || {})) {
          valid &&= Number.isFinite(result.values[name]) && Math.abs(result.values[name] - expected) < 1e-4
        }
        for (const [name, expected] of Object.entries(fixture.points || {})) {
          valid &&= expected.every((value, index) => Number.isFinite(result.points[name][index]) && Math.abs(result.points[name][index] - value) < 1e-4)
        }
        if (fixture.exact) {
          const allOk = result.reports.flatMap(r => r.results).filter(r => r.status === 'ok')
          const value = allOk.find(item => item.value && fixture.exact.test(item.value))?.value
          valid &&= !!value && result.restoredValues.some(restored => restored.endsWith(value))
        }
        result.outcome = valid ? (result.reports.length > 1 ? 'corrected' : 'first-pass') : 'failed'
        await mkdir('test-results', { recursive: true })
        await appendFile(`test-results/math-hard-${live ? 'live' : 'reference'}.jsonl`, JSON.stringify(result) + '\n')
        await testInfo.attach('math-hard-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
        expect(valid, JSON.stringify({ id: result.id, error: result.error, values: result.values, points: result.points, lastResults: final?.results })).toBe(true)
      })
    }
  })
}
