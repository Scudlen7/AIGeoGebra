// FROZEN LIVE EVAL SPEC — DO NOT MODIFY DURING EVOLUTIONARY ITERATION ROUNDS.
// Opt-in via LIVE_GEOGEBRA=1 (reference commands on real GeoGebra 5.4) or LIVE_LLM=1 (real LLM + real GeoGebra).

import { test, expect } from '@playwright/test'
import { mkdir, appendFile } from 'node:fs/promises'
import { openCalculator, runCase } from '../eval/run-case.mjs'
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
      await openCalculator(page, mode)
      model = (await (await page.request.get('/api/status')).json()).model
      if (live) expect(model).toBeTruthy()
    })
    test.afterAll(async () => { await context?.close() })

    if (mode === 'geometry' && !live) {
      test('hg2 rejects plausible but incorrect constructions on a real board', async () => {
        const fixture = modeCases.find(item => item.id === 'hg2')
        const start = ['A=(0,0)', 'B=(8,0)', 'c=Circle(A,4)', 'P=Point(c)']
        for (const tail of [
          ['d=Distance(A,B)'],
          ['Q=Midpoint(P,B)', 'R=Midpoint(A,P)', 'k=Locus(R,P)'],
          ['Q=(x(P)+2,y(P))', 'k=Locus(Q,P)'],
        ]) {
          const result = await runCase(page, { ...fixture, commands: [...start, ...tail] }, 'reference', null)
          expect(result.failures).not.toContain('execution')
          expect(result.outcome).toBe('failed')
        }
      })
    }

    for (const fixture of modeCases) {
      test(fixture.id + ': ' + fixture.prompt, async ({}, testInfo) => {
        test.setTimeout(180000)
        const result = await runCase(page, fixture, live ? 'full' : 'reference', live ? model : null)
        await mkdir('test-results', { recursive: true })
        await appendFile(`test-results/math-hard-${live ? 'live' : 'reference'}.jsonl`, JSON.stringify(result) + '\n')
        await testInfo.attach('math-hard-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
        if (result.failures.length) await page.screenshot({ path: `test-results/math-${fixture.id}.png` })
        expect(result.failures, JSON.stringify(result)).toEqual([])
      })
    }
  })
}
