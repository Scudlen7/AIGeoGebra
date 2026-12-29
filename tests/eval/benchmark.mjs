import { createHash } from 'node:crypto'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { hardMathCases } from './hard-math-cases.mjs'
import { openCalculator, runCase } from './run-case.mjs'
import { summarize } from './metrics.mjs'

const { values: { live, pilot } } = parseArgs({ options: { live: { type: 'boolean' }, pilot: { type: 'boolean' } } })
const cases = pilot
  ? hardMathCases.filter(item => ['hg1', 'hg2', 'hf1'].includes(item.id))
  : (await import('./holdout.mjs')).holdout
const ids = cases.map(item => item.id)
if (new Set(ids).size !== ids.length || cases.length !== (pilot ? 3 : 100)) throw new Error('Invalid case set')

const started = new Date().toISOString()
const suite = pilot ? 'pilot' : 'holdout-v1'
const version = createHash('sha256').update(JSON.stringify(cases, (_, v) => v instanceof RegExp ? v.source : v)).digest('hex')
const dir = 'eval-results/' + started.replaceAll(':', '-') + '-' + suite + (live ? '-live' : '-reference')
await mkdir(dir, { recursive: true })
console.log(dir)
if (live) process.env.LLM_ENABLE_PLATFORM_MODELS = 'true'
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
const rows = []
let browser
try {
  await server.listen()
  const baseURL = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch()
  const model = live ? (await (await fetch(baseURL + '/api/status')).json()).model : null
  if (live && !model) throw new Error('No local model configured')
  const fingerprint = createHash('sha256')
  for (const file of ['src/chat.ts', 'src/prompt.ts', 'src/board-exec.ts', 'tests/eval/grade.mjs', 'tests/eval/run-case.mjs']) {
    fingerprint.update((await readFile(file, 'utf8')).replaceAll('\r\n', '\n'))
  }
  const meta = { suite, version, runtimeHash: fingerprint.digest('hex'), started, model, thinking: false, ids }
  await writeFile(dir + '/manifest.json', JSON.stringify(meta, null, 2))
  let page, mode
  for (const [index, fixture] of cases.entries()) {
    if (fixture.mode !== mode) {
      await page?.close()
      mode = fixture.mode
      page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } })
      await openCalculator(page, mode)
    }
    const arms = index % 2 ? ['full', 'control'] : ['control', 'full']
    for (const arm of live ? arms : ['reference']) {
      const row = await runCase(page, fixture, arm, model)
      await appendFile(dir + '/results.jsonl', JSON.stringify(row) + '\n')
      rows.push(row)
      console.log(fixture.id, arm, row.outcome, row.failures.join(','), row.durationMs, 'ms', row.usage.length, 'requests')
      if (live && (!row.usage.length || row.usage.some(r => [401, 402, 403].includes(r.status)))) {
        throw new Error('Model unavailable, check local configuration. No score for an incomplete run.')
      }
    }
  }
  const summary = live ? summarize(rows, ids) : { total: rows.length, passed: rows.filter(r => !r.failures.length).length }
  await writeFile(dir + '/summary.json', JSON.stringify({ ...meta, ...summary }, null, 2))
  const { byMode, ...overall } = summary
  console.log(JSON.stringify(overall, null, 2))
  if (!live && summary.total !== summary.passed) process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
