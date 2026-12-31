import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { prepare, unknown, type Proof, type Result } from './claims.ts'

const request = z.object({ prompt: z.string().max(2000), claim: z.unknown().optional() }).strict()
const trusted = new Set(['propext', 'Classical.choice', 'Quot.sound'])
export function source(plans: Proof[]) {
  const real = plans.some(p => p.statement.includes('Real.sqrt')) ? 'Tactic.NormNum.RealSqrt' : 'Basic.Real.Basic'
  const imports = 'module\npublic import Mathlib.' + real + '\nimport Mathlib.Tactic.Linarith\nimport Mathlib.Tactic.Ring\n'
  return imports + plans.map(({ statement, proof }, i) =>
    '\npublic theorem checked' + i + ' : ' + statement + ' := by\n  ' + proof.replaceAll('\n', '\n  ') +
    '\n#print axioms checked' + i + '\n'
  ).join('')
}

export function checkOutput(output: string, count: number) {
  const found = new Set<string>()
  for (const line of output.trim().split('\n')) {
    if (!line) continue
    const msg = JSON.parse(line)
    if (msg.severity === 'error') return /linarith failed to find a contradiction|unsolved goals/.test(msg.data) ? 'unproved' : 'lean-error'
    if (msg.severity !== 'information') continue
    const match = /^'(checked\d+)' (?:does not depend on any axioms|depends on axioms: \[([^\]]+)\])$/.exec(msg.data.trim())
    if (!match) continue
    if (match[2]?.split(/,\s*/).some(name => !trusted.has(name))) return 'untrusted-axiom'
    found.add(match[1])
  }
  for (let i = 0; i < count; ++i) if (!found.has('checked' + i)) return 'missing-certificate'
}

export function runLean(plans: Proof[]) {
  const start = performance.now()
  const result = spawnSync('/usr/bin/time', [
    '-f', 'rssKiB=%M', 'timeout', '-k', '1s', '45s', 'lean', '--stdin', '--json', '-j1',
  ], { input: source(plans), encoding: 'utf8', maxBuffer: 2 ** 20 })
  const elapsedMs = Math.round(performance.now() - start)
  const peakKiB = Number(/rssKiB=(\d+)/.exec(result.stderr ?? '')?.[1]) || null
  let reason: string | undefined
  try {
    if (result.status === 124 || result.status === 137) reason = 'timeout'
    else if (result.error || result.status === null || result.status > 1) reason = 'runner-error'
    else {
      reason = checkOutput(result.stdout, plans.length)
      if (result.status !== 0 && !reason) reason = 'lean-error'
    }
  } catch {
    reason = 'invalid-output'
  }
  return { elapsedMs, peakKiB, reason, log: result.stdout || result.stderr || result.error?.message || '' }
}

export function plan(input: unknown): Proof | Result {
  const parsed = request.safeParse(input)
  return parsed.success ? prepare(parsed.data.prompt, parsed.data.claim) : unknown('invalid-request')
}

export function verify(input: unknown) {
  const task = plan(input)
  if ('status' in task) return task
  const { elapsedMs, peakKiB, reason } = runLean([task])
  const evidence = { statement: task.statement, elapsedMs, peakKiB }
  if (reason) return { ...unknown(reason), ...evidence }
  return { status: task.target, ...evidence, witness: task.witness }
}

if (import.meta.main) {
  const input = readFileSync(0, 'utf8')
  let parsed: unknown
  try {
    if (input.length <= 8192) parsed = JSON.parse(input.trim())
  } catch {
    // Malformed inputs are treated as invalid requests by the schema.
  }
  console.log(JSON.stringify(verify(parsed), null, 2))
}
