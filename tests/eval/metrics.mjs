export function readTokens(text = '') {
  let tokens = null
  for (const line of text.split('\n')) {
    if (!line.includes('"usage"')) continue
    try {
      const usage = JSON.parse(line.replace(/^data:\s*/, '')).usage
      const input = usage?.prompt_tokens
      const output = usage?.completion_tokens
      if ([input, output].every(n => Number.isSafeInteger(n) && n >= 0)) tokens = { input, output }
    } catch { /* A broken stream does not establish token usage. */ }
  }
  return tokens
}

function totals(rows) {
  const passed = rows.filter(row => row.outcome !== 'failed').length
  const times = rows.map(row => row.durationMs).sort((a, b) => a - b)
  const requests = rows.flatMap(row => row.usage)
  const known = requests.filter(item => item.input != null && item.output != null)
  const input = known.reduce((sum, item) => sum + item.input, 0)
  const output = known.reduce((sum, item) => sum + item.output, 0)
  const durationMs = times.reduce((sum, ms) => sum + ms, 0)
  return {
    total: rows.length, passed, percent: 100 * passed / rows.length,
    outcomes: Object.fromEntries(Object.entries(Object.groupBy(rows, r => r.outcome)).map(([k, v]) => [k, v.length])),
    retriedCases: rows.filter(row => row.retries.length).length,
    requests: requests.length, knownRequests: known.length, knownInput: input, knownOutput: output,
    knownTokens: input + output, tokens: known.length === requests.length ? input + output : null,
    toolBatches: rows.reduce((sum, item) => sum + item.toolBatches, 0),
    durationMs, meanMs: durationMs / times.length,
    medianMs: (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2,
    p95Ms: times[Math.ceil(times.length * 0.95) - 1],
  }
}

function compare(rows) {
  const controls = rows.filter(r => r.arm === 'control')
  const treatment = rows.filter(r => r.arm === 'full')
  const control = totals(controls)
  const full = totals(treatment)
  const baseline = new Set(controls.filter(r => r.outcome !== 'failed').map(r => r.id))
  const gains = treatment.filter(r => r.outcome !== 'failed' && !baseline.has(r.id)).map(r => r.id)
  const losses = treatment.filter(r => r.outcome === 'failed' && baseline.has(r.id)).map(r => r.id)
  const gained = gains.length
  const lost = losses.length
  const net = gained - lost
  // Two-sided exact McNemar test on the discordant pairs only.
  const n = gained + lost
  let mass = 2 ** -n
  let tail = mass
  for (let k = 1; k <= Math.min(gained, lost); k++) {
    mass *= (n - k + 1) / k
    tail += mass
  }
  return {
    control, full,
    paired: {
      gained, lost, net, gains, losses, deltaPp: 100 * net / controls.length, pExact: Math.min(1, 2 * tail),
      extraRequests: full.requests - control.requests, extraMs: full.durationMs - control.durationMs,
      extraTokens: full.tokens === null || control.tokens === null ? null : full.tokens - control.tokens,
    },
  }
}

export function summarize(rows, ids) {
  if (!ids.length || new Set(ids).size !== ids.length) throw new Error('invalid case ids')
  if (new Set(rows.map(r => r.model)).size > 1) throw new Error('mixed models')
  if (new Set(rows.map(r => r.thinking)).size > 1) throw new Error('mixed thinking settings')
  const seen = new Map()
  for (const row of rows) {
    const key = row.id + '/' + row.arm
    if (!ids.includes(row.id) || !['control', 'full'].includes(row.arm)) throw new Error('unexpected ' + key)
    if (!['first-pass', 'multi-step', 'retried', 'corrected', 'failed'].includes(row.outcome)) throw new Error('invalid outcome ' + key)
    if (seen.has(key)) throw new Error('duplicate ' + key)
    seen.set(key, row)
  }
  for (const id of ids) {
    const a = seen.get(id + '/control')
    const b = seen.get(id + '/full')
    if (!a || !b || a.mode !== b.mode) throw new Error('missing pair for ' + id)
  }
  const byMode = Object.entries(Object.groupBy(rows, row => row.mode))
  return { ...compare(rows), byMode: Object.fromEntries(byMode.map(([mode, items]) => [mode, compare(items)])) }
}
