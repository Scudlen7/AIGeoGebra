function checkLocus(api, fixture, point, check, failures) {
  const { A, B } = fixture.points
  const { radius } = fixture.locus
  const definition = name => api.getCommandString(name, false).replace(/\s/g, '').replace('(', '[').replace(')', ']')
  if (!/^Point\[c(?:,.*)?\]$/.test(definition('P')) || definition('k') !== 'Locus[Q,P]') {
    failures.push('locus:dependencies')
    return
  }
  const initial = point('P')
  const midpoint = ([x, y]) => [(x + B[0]) / 2, (y + B[1]) / 2]
  check('P:radius', Math.hypot(initial[0] - A[0], initial[1] - A[1]), radius)
  check('Q:initial', point('Q'), midpoint(initial))
  try {
    // Probe off the path so a free point cannot pass as a constrained one.
    for (const [u, v] of [[0, 1], [-0.8, 0.6], [0, -1], [1, 0]]) {
      const expected = [A[0] + radius * u, A[1] + radius * v]
      api.setCoords('P', A[0] + 2 * radius * u, A[1] + 2 * radius * v)
      check('P:path', point('P'), expected)
      check('Q:midpoint', point('Q'), midpoint(expected))
      if (!api.isDefined('k')) failures.push('k:undefined')
    }
  } finally {
    api.setCoords('P', ...initial)
  }
}

function checkCas(board, fixture, failures) {
  const match = board.listObjects().find(obj =>
    (!fixture.exactName || obj.name === fixture.exactName) && obj.value && fixture.exact.test(obj.value))
  if (!match) {
    failures.push('cas:exact')
    return []
  }
  const xml = board.captureBoard()
  board.resetBoard()
  board.restoreBoard(xml)
  const restored = board.listObjects().find(obj => obj.name === match.name)
  if (restored?.value !== match.value) failures.push('cas:restore')
  return [restored?.value]
}

export function gradeCase(fixture, { reports, error, retries = [] }, board) {
  const api = board.getApi()
  const failures = []
  const values = {}
  const points = {}
  let restoredValues = []
  const final = reports.at(-1)
  if (error) failures.push('runtime')
  if (!final?.results.length || final.results.some(item => item.status !== 'ok')) failures.push('execution')
  const defined = name => api.exists(name) && api.isDefined(name)
  const point = (name, dimensions = 2) => [
    api.getXcoord(name), api.getYcoord(name), ...(dimensions === 3 ? [api.getZcoord(name)] : []),
  ]
  function check(name, actual, expected) {
    const close = (x, y) => Number.isFinite(x) && Math.abs(x - y) < 1e-6
    const valid = Array.isArray(expected)
      ? expected.every((x, i) => close(actual?.[i], x))
      : close(actual, expected)
    if (!valid) failures.push(name)
  }
  for (const [name, expected] of Object.entries(fixture.values || {})) {
    values[name] = defined(name) ? api.getValue(name) : null
    check(name, values[name], expected)
  }
  for (const [name, expected] of Object.entries(fixture.points || {})) {
    points[name] = defined(name) && api.getObjectType(name) === 'point' ? point(name, expected.length) : null
    if (!fixture.unordered) check(name, points[name], expected)
  }
  if (fixture.unordered) {
    const byX = (a, b) => a?.[0] - b?.[0]
    const actual = Object.values(points).sort(byX)
    Object.values(fixture.points).sort(byX).forEach((expected, index) => check('intersections', actual[index], expected))
  }
  for (const [name, type] of Object.entries(fixture.types || {})) {
    if (!defined(name) || ![type].flat().includes(api.getObjectType(name)) || !api.getVisible(name)) failures.push(name + ':type')
  }
  if (!failures.length) {
    for (const [expression, expected] of Object.entries(fixture.probes || {})) {
      values[expression] = api.getValue(expression)
      check(expression, values[expression], expected)
    }
  }
  for (const [name, samples] of Object.entries(fixture.functions || {})) {
    if (!defined(name) || !['function', 'line'].includes(api.getObjectType(name)) || !api.getVisible(name)) {
      failures.push(name + ':function')
      continue
    }
    for (const [x, expected] of Object.entries(samples)) {
      const expression = name + '(' + x + ')'
      values[expression] = api.getValue(expression)
      check(expression, values[expression], expected)
    }
  }
  if (fixture.dashed && !board.listObjects().some(obj => obj.type === 'segment'
    && /^Segment\[(O,A|A,O)\]$/.test(obj.command.replace(/\s/g, '')) && api.getVisible(obj.name) && api.getLineStyle(obj.name) === 2)) {
    failures.push('OA:style')
  }
  if (fixture.locus && !failures.length) {
    points.P = point('P')
    points.Q = point('Q')
    checkLocus(api, fixture, point, check, failures)
  }
  if (fixture.exact && !failures.length) restoredValues = checkCas(board, fixture, failures)
  if (!fixture.exact && !Object.keys(values).length && !Object.keys(points).length) failures.push('no-oracle')

  const corrected = reports.slice(0, -1).some(report => !report.undo &&
    report.results.some(item => item.status === 'failed' || item.status === 'rolledBack'))
  const outcome = failures.length ? 'failed'
    : corrected ? 'corrected'
    : retries.some(at => at < reports.length) ? 'retried'
    : reports.length > 1 ? 'multi-step' : 'first-pass'
  return { outcome, failures: [...new Set(failures)], values, points, restoredValues }
}
