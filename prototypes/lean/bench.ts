import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { cases } from './cases.ts'
import { plan, runLean, source } from './verify.ts'
import type { Proof } from './claims.ts'

const dir = import.meta.dirname + '/.results'
mkdirSync(dir, { recursive: true })
const version = execFileSync('lean', ['--version'], { encoding: 'utf8' }).trim()
console.log(version, process.version)
const csv = ['run,id,expected,actual,reason,elapsed_ms,peak_rss_kib']
const ready: Proof[] = []
let failures = 0
const record = (round: number, id: string, expected: string, actual: string, reason = '', ms = 0, rss: number | null = null) => {
  const row = [round, id, expected, actual, reason, ms, rss].join(',')
  console.log(row)
  csv.push(row)
  if (expected !== actual || (ms && !rss) || (reason && ![
    'unsupported-claim', 'snapshot-conflict', 'degenerate-angle', 'unproved', 'ordinary-task',
  ].includes(reason))) failures++
}

for (let round = 1; round <= 3; round++) {
  const load = runLean([])
  record(round, 'imports', 'ok', load.reason ?? 'ok', load.reason, load.elapsedMs, load.peakKiB)
  if (load.reason) throw new Error(load.log)
  for (const [id, prompt, expected, claim] of cases) {
    const task = plan({ prompt, claim })
    if ('status' in task) {
      record(round, id, expected, task.status, task.reason)
      continue
    }
    const { elapsedMs, peakKiB, reason, log } = runLean([task])
    const actual = reason ? 'unknown' : task.target
    record(round, id, expected, actual, reason, elapsedMs, peakKiB)
    if (round === 1) {
      writeFileSync(dir + '/' + id + '.lean', source([task]))
      if (!reason) ready.push(task)
    }
    if (reason) writeFileSync(dir + '/' + id + '-' + round + '.log', log)
  }
  if (ready.length) {
    const batch = runLean(ready)
    record(round, 'batch-' + ready.length, 'ok', batch.reason ?? 'ok', batch.reason, batch.elapsedMs, batch.peakKiB)
    if (batch.reason) writeFileSync(dir + '/batch-' + round + '.log', batch.log)
  }
}
writeFileSync(dir + '/results.csv', csv.join('\n') + '\n')
if (failures) throw new Error(failures + ' unexpected results. See .results/ for Lean diagnostics.')
