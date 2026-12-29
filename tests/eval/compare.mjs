import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { openCalculator, runCase } from './run-case.mjs'
import { summarize } from './metrics.mjs'

const { values: { live, regression, baseline, suite: selected, 'ggb-cache': cache } } = parseArgs({ options: {
  live: { type: 'boolean' }, regression: { type: 'boolean' }, baseline: { type: 'string' }, suite: { type: 'string' },
  'ggb-cache': { type: 'string' },
} })
const paper = selected ?? (regression ? 'v1' : 'v2')
assert.ok(['v1', 'v2', 'v3'].includes(paper), 'Unknown suite')
assert.ok(!regression || !baseline, 'Regression uses the previously recorded full arm')
assert.ok(!live || regression || baseline, 'Use --baseline <trusted old checkout> for a paired live run')
const cases = (await import(paper === 'v1' ? './holdout.mjs' : './holdout-' + paper + '.mjs')).holdout
const ids = cases.map(f => f.id)
assert.equal(ids.length, 100)
assert.equal(new Set(ids).size, ids.length)
const roots = baseline ? { baseline: resolve(baseline), candidate: process.cwd() } : { candidate: process.cwd() }
const started = new Date().toISOString()
const suite = (regression ? 'regression-' : 'holdout-') + paper
const dir = 'eval-results/' + started.replaceAll(':', '-') + '-' + suite + (live ? '-live' : '-reference')
const version = createHash('sha256').update(JSON.stringify(cases, (_, v) => v instanceof RegExp ? v.source : v)).digest('hex')
const source = async (root, path) => (await readFile(resolve(root, path), 'utf8')).replaceAll('\r\n', '\n')
async function runtimeHash(root) {
  const hash = createHash('sha256')
  for (const file of ['src/chat.ts', 'src/prompt.ts', 'src/board-exec.ts', 'tests/eval/grade.mjs', 'tests/eval/run-case.mjs']) {
    const code = await source(root, file)
    if (file.startsWith('tests/')) {
      const runner = await readFile(new URL('../../' + file, import.meta.url), 'utf8')
      assert.ok(code === runner.replaceAll('\r\n', '\n'), 'Grader or runner changed: ' + file)
    }
    hash.update(code)
  }
  // Keep the published digest for revisions that predate the local answer check.
  if (existsSync(resolve(root, 'src/answer-check.ts'))) {
    hash.update(await source(root, 'src/answer-check.ts'))
    hash.update(await source(root, 'src/probability.ts'))
  }
  return hash.digest('hex')
}

const hashes = {}
for (const [name, root] of Object.entries(roots)) hashes[name] = await runtimeHash(root)
if (baseline) assert.notEqual(hashes.baseline, hashes.candidate, 'Both versions have the same code')
// Only serve the two byte-identical static assets used for the paired run.
const scripts = new Map()
if (cache !== undefined) {
  const build = '7589277FB6867135E5CC7D2D59F27070'
  for (const [name, path, digest] of [
    ['web3d.js', build + '.cache.js', 'e778fdc97d742e4287c489fb3e72ee40ea0e8fe63e6499cfd70fdff47ee2172a'],
    ['cas.js', 'deferredjs/' + build + '/2.cache.js', 'a18884931d45018fcd30a9b9610d0f26fef08e0413ae97838d7f8d56b38446a0'],
  ]) {
    const bytes = await readFile(resolve(cache, name))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, 'Unexpected GeoGebra script: ' + name)
    scripts.set('https://www.geogebra.org/apps/5.4.931.2/web3d/' + path, bytes)
  }
}
await mkdir(dir, { recursive: true })
console.log(dir)
if (live) process.env.LLM_ENABLE_PLATFORM_MODELS = 'true'
const browser = await chromium.launch()
const servers = []
const targets = []
const rows = []
try {
  for (const [revision, root] of Object.entries(roots)) {
    const server = await createServer({
      root, cacheDir: resolve('eval-results/cache-' + revision),
      server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error',
    })
    servers.push(server)
    await server.listen()
    const baseURL = 'http://127.0.0.1:' + server.httpServer.address().port
    const model = live ? (await (await fetch(baseURL + '/api/status')).json()).model : null
    if (live) assert.ok(model && (!targets.length || model === targets[0].model), 'Missing or different local models')
    targets.push({ revision, baseURL, model })
  }
  const meta = { suite, version, hashes, started, model: targets[0].model, thinking: false, ids }
  if (scripts.size) meta.cachedScripts = [...scripts.keys()]
  await writeFile(dir + '/manifest.json', JSON.stringify(meta, null, 2))
  let mode
  for (const [index, fixture] of cases.entries()) {
    if (fixture.mode !== mode) {
      mode = fixture.mode
      await Promise.all(targets.map(async target => {
        // Retry only applet loading, never a started answer.
        for (let attempt = 1; ; attempt++) {
          await target.page?.close()
          target.page = await browser.newPage({ baseURL: target.baseURL, viewport: { width: 1440, height: 900 } })
          for (const [url, body] of scripts) {
            await target.page.route(url, route => route.fulfill({ contentType: 'text/javascript', body }))
          }
          try {
            await openCalculator(target.page, mode)
            break
          } catch (error) {
            if (attempt === 3) throw error
            console.warn('Reloading calculator', target.revision, mode)
          }
        }
      }))
    }
    for (const { page, model, revision } of index % 2 ? [...targets].reverse() : targets) {
      const row = { ...await runCase(page, fixture, live ? 'full' : 'reference', model), revision }
      await appendFile(dir + '/results.jsonl', JSON.stringify(row) + '\n')
      rows.push(row)
      console.log(row.id, revision, row.outcome, row.failures.join(','), row.durationMs, row.usage.length)
      if (live) assert.ok(row.usage.length && !row.usage.some(r => [401, 402, 403].includes(r.status)), 'Check local model access')
    }
  }
  for (const [name, root] of Object.entries(roots)) assert.equal(await runtimeHash(root), hashes[name])
  assert.equal(rows.length, targets.length * ids.length)
  const summary = { total: rows.length, passed: rows.filter(r => !r.failures.length).length }
  if (live && baseline) {
    // Map version names only for the existing paired statistics. Both executions used full recovery.
    const { control, full, paired } = summarize(rows.map(r => ({ ...r, arm: r.revision === 'baseline' ? 'control' : 'full' })), ids)
    Object.assign(summary, { baseline: control, candidate: full, paired })
  }
  await writeFile(dir + '/summary.json', JSON.stringify({ ...meta, ...summary }, null, 2))
  console.log(JSON.stringify(summary))
  if (!live && summary.total !== summary.passed) process.exitCode = 1
} finally {
  await browser.close()
  await Promise.all(servers.map(server => server.close()))
}
