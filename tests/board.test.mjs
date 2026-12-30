import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadTs } from './load-ts.mjs'

const board = await loadTs('src/board.ts')
const { modeDefinition } = await loadTs('src/modes.ts')

async function mount(perspective, appName = perspective ? 'classic' : 'geometry') {
  const listeners = new Map()
  const objects = new Map()
  const fake = {
    xml: '<geogebra><construction/></geogebra>',
    perspectives: [],
    setErrorDialogsActive() {},
    evalCommandCAS: () => '2',
    deleteObject: (name) => objects.delete(name),
    setSize() {},
    setPerspective(value) { this.perspective = value; this.perspectives.push(value) },
    setRounding(value) { this.rounding = value },
    getAllObjectNames: () => [...objects.keys()],
    getObjectType: () => 'numeric',
    getCommandString: (name) => objects.get(name),
    getValueString: (name) => objects.get(name),
    getValue: (name) => objects.has(name) ? Number(objects.get(name).split('=')[1]) : 0,
    getXML() { return this.xml },
    setXML(xml) { this.xml = xml; emit('Clear'); listeners.get('Update')?.clear() },
    evalCommand(command) {
      const name = command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*=/)?.[1]
      if (!name) return false
      objects.set(name, command)
      emit('Add', name)
      return true
    },
    reset() { objects.clear(); emit('Clear') },
  }
  function emit(type, ...args) {
    for (const listener of listeners.get(type) ?? []) listener(...args)
  }
  for (const type of ['Add', 'Remove', 'Update', 'Rename', 'Clear', 'StoreUndo', 'Client']) {
    fake[`register${type}Listener`] = (listener) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(listener)
    }
    fake[`unregister${type}Listener`] = (listener) => listeners.get(type)?.delete(listener)
  }
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {} }),
    querySelector: () => null,
  }
  globalThis.window = {
    setTimeout, clearTimeout,
    GGBApplet: class {
      constructor(parameters) { this.parameters = parameters; fake.options = parameters }
      inject() { this.parameters.appletOnLoad(fake) }
      setHTML5Codebase() {}
    },
  }
  await board.mountBoard({ appendChild() {}, clientWidth: 900, clientHeight: 600 }, {
    ...modeDefinition(perspective ? 'probability' : appName).applet, appName, perspective,
  })
  return { fake, emit, listeners }
}

test('keyboard starts closed and command preview only highlights existing objects without editing them', async () => {
  const { fake } = await mount(undefined, 'graphing')
  assert.equal(fake.options.showKeyboardOnFocus, false)
  assert.equal(fake.options.disableAutoScale, true, 'setSize controls the board without a second scale transform')
  assert.equal(fake.perspective, '-A', 'narrow graphing boards start with a collapsed drawer')
  assert.ok(fake.options.width * 2 / 7 >= 320, 'the drawer can reopen wide enough for coordinates')
  const selected = new Set()
  fake.addMultiuserSelection = (_id, _name, _color, label) => selected.add(label)
  fake.removeMultiuserSelections = () => selected.clear()
  board.executeCommands(['A=(0,0)', 'B=(1,0)'])
  const before = board.listObjects()
  board.highlightObjects(['A', 'B', 'deleted'])
  assert.deepEqual([...selected], ['A', 'B'])
  board.highlightObjects([])
  assert.equal(selected.size, 0)
  assert.deepEqual(board.listObjects(), before)
})

test('the scientific calculator keeps an input row for manual keyboard entry', async () => {
  const { fake } = await mount(undefined, 'scientific')
  assert.equal(fake.options.showAlgebraInput, true)
  assert.equal(fake.options.showKeyboardOnFocus, false)
  assert.deepEqual(fake.perspectives, [])
})

test('full snapshots retain earlier turns, manual edits and more than 24 objects', async () => {
  const { fake } = await mount()
  const xml = `<geogebra><euclidianView/><construction>${Array.from({ length: 35 }, (_, i) => `<element label="p${i}"/>`).join('')}<element label="manual"/></construction></geogebra>`
  fake.xml = xml
  const saved = board.captureBoard()
  fake.xml = '<geogebra><construction/></geogebra>'
  board.restoreBoard(saved)
  assert.equal(board.captureBoard(), xml)
  board.unmountBoard()
  assert.equal(board.captureBoard(), null)
})

test('restoring probability snapshots retains the probability perspective', async () => {
  const { fake } = await mount('B')
  board.restoreBoard('<geogebra><probabilityCalculator/></geogebra>')
  assert.equal(fake.perspective, 'B')
  assert.equal(fake.rounding, '5')
})

test('manual edits notify, restoring does not, and old applet events are ignored', async () => {
  const first = await mount()
  let changes = 0
  const stop = board.onBoardChange(() => changes++)
  first.emit('Add', 'A')
  first.emit('Update', 'A')
  first.emit('Client', { type: 'viewChanged3D' })
  assert.equal(changes, 3)
  board.restoreBoard('<geogebra><construction/></geogebra>')
  assert.equal(changes, 3)
  await Promise.resolve()
  first.emit('Update', 'A')
  assert.equal(changes, 4, 'object updates continue after setXML clears listeners')
  stop()
  first.emit('Add', 'B')
  assert.equal(changes, 4)
  board.onBoardChange(() => changes++)
  await mount()
  first.emit('Add', 'C')
  assert.equal(changes, 4, 'unmounted applets cannot update the active session')
})

test('legacy command recovery replays over 24 commands and stops on first failure', async () => {
  await mount()
  const commands = Array.from({ length: 35 }, (_, i) => `p${i} = ${i}`)
  const restored = board.restoreCommands(commands, 'scientific', { enforceAngle: false })
  assert.equal(restored.results.length, 35)
  assert.ok(restored.results.every((item) => item.status === 'ok'))
  assert.equal(restored.objects.length, 35)
  await mount()
  const failed = board.restoreCommands([...commands.slice(0, 25), 'bad = unknown', 'after = 1'], 'scientific')
  assert.equal(failed.results[25].status, 'failed')
  assert.equal(failed.results[26].status, 'skipped')
  assert.equal(failed.objects.length, 25)
  await mount()
  assert.equal(board.executeCommands(commands, 'scientific').results.length, 24, 'new AI calls still have their original command limit')
})

test('a timed-out applet cannot replace the active API when loading eventually finishes', async () => {
  const { fake } = await mount()
  let timeout
  let parameters
  globalThis.window = {
    setTimeout(callback, delay) { if (delay === 90_000) timeout = callback; return 1 },
    clearTimeout() {},
    GGBApplet: class {
      constructor(value) { parameters = value }
      inject() {}
      setHTML5Codebase() {}
    },
  }
  const loading = board.mountBoard({ appendChild() {} }, { appName: 'geometry', showToolBar: true, showAlgebraInput: true })
  await Promise.resolve()
  assert.equal(typeof timeout, 'function', 'a first visit needs time to download the shared GeoGebra runtime')
  timeout()
  await assert.rejects(loading, /超时/)
  parameters.appletOnLoad(fake)
  assert.equal(board.getApi(), null)
})

test('a stalled GeoGebra script is discarded so a later board mount can retry', async () => {
  const { fake } = await mount()
  const scripts = []
  const timers = new Map()
  let timerId = 0
  globalThis.document.head = { appendChild: (script) => scripts.push(script) }
  globalThis.document.createElement = () => ({ style: {}, remove() { this.removed = true } })
  globalThis.window = {
    setTimeout(callback) { timers.set(++timerId, callback); return timerId },
    clearTimeout(id) { timers.delete(id) },
  }
  const host = { appendChild() {} }
  const options = { appName: 'geometry', showToolBar: true, showAlgebraInput: true }
  const loading = board.mountBoard(host, options)
  const expired = assert.rejects(loading, /超时/)
  for (const run of timers.values()) run()
  await expired
  const retry = board.mountBoard(host, options)
  assert.equal(scripts.length, 2, 'retry must request a new script')
  assert.equal(scripts[0].removed, true)
  window.GGBApplet = class {
    constructor(parameters) { this.parameters = parameters }
    inject() { this.parameters.appletOnLoad(fake) }
  }
  scripts[1].onload()
  await retry
  assert.equal(board.getApi(), fake)
})

test('CAS has time to initialize its symbolic engine after loading its UI', async () => {
  const { fake } = await mount()
  document.querySelector = selector => selector === 'iframe#web3d' ? {} : null
  const timers = new Map()
  let onLoad, deadlines = 0
  fake.evalCommandCAS = () => '?'
  globalThis.window = {
    setTimeout(callback, delay) {
      if (delay >= 30_000) deadlines++
      timers.set(delay, callback)
      return delay
    },
    clearTimeout(delay) { timers.delete(delay) },
    GGBApplet: class {
      constructor(parameters) { onLoad = parameters.appletOnLoad }
      inject() {}
    },
  }
  const loading = board.mountBoard({ appendChild() {} }, { appName: 'cas', showToolBar: true, showAlgebraInput: true })
  await Promise.resolve()
  assert.equal(timers.has(60_000), true)
  onLoad(fake)
  assert.equal(board.getApi(), null)
  assert.equal(timers.has(60_000), false, 'the applet deadline must not expire during the second download')
  assert.equal(timers.has(7 * 60_000), true)
  timers.get(100)()
  assert.equal(deadlines, 2, 'polling must not keep extending the deadline')
  fake.evalCommandCAS = () => '2'
  timers.get(100)()
  await loading
  assert.equal(board.getApi(), fake)
  assert.equal(timers.has(7 * 60_000), false)
})

test('probability sync resolves existing numeric variables and tolerates reordered XML attributes', async () => {
  const { fake } = await mount('B')
  fake.evalCommand('n = 4')
  fake.xml = '<geogebra><probabilityCalculator><distribution parameters="0,1" isOverlayActive="false" isCumulative="false" type="0"/><interval high="1" low="0" mode="0"/></probabilityCalculator></geogebra>'
  const result = board.executeCommands(['p = 1 - Poisson(3, n - 1, true)'], 'probability')
  assert.equal(result.results[0].status, 'ok')
  assert.match(fake.xml, /<distribution type="14"/)
  assert.match(fake.xml, /<interval mode="2" low="4"/)
  assert.deepEqual(fake.perspectives, ['B', 'B'], 'refresh the distribution selector and cumulative toggle after XML sync')
})

test('CAS capture and restore omit orphan expressions but retain labelled results and other modes', async () => {
  const { fake } = await mount(undefined, 'cas')
  const start = '<geogebra app="cas"><construction>'
  const valid = '<expression label="a" exp="2"/><element type="symbolic" label="a"/></construction></geogebra>'
  const broken = start + '<expression exp="Simplify((u = 3, u = 2))"/>\n' + valid
  fake.xml = broken
  assert.equal(board.captureBoard(), start + valid)
  board.restoreBoard(broken)
  assert.equal(fake.xml, start + valid)
  const paired = start + '<expression exp="2"/><element type="symbolic" label="b"/>' + valid
  board.restoreBoard(paired)
  assert.equal(fake.xml, paired)
  const other = broken.replace('app="cas"', 'app="geometry"')
  board.restoreBoard(other)
  assert.equal(fake.xml, other)
})

test('CAS returns exact values and stops on an undefined result', async () => {
  await mount(undefined, 'cas')
  const report = board.executeCommands(['a = 10/21', 'b = ?', 'c = 1'], 'cas')
  assert.deepEqual(report.results.map(item => item.status), ['ok', 'failed', 'skipped'])
  assert.equal(report.results[0].value, '10/21')
  assert.deepEqual(report.objects.map(item => item.name), ['a'])
})

test('construction commands and evaluated values survive independently', async () => {
  const { fake } = await mount()
  fake.getObjectType = () => 'point'
  fake.getCommandString = name => {
    if (name === 'A') throw new Error('no definition')
    return 'Midpoint[A, B]'
  }
  fake.getValueString = (name, localized) => localized !== false ? 'rounded' :
    name === 'A' ? 'A = (0, 0)' : name === 'B' ? 'B = (3, -1)' : 'O = (1.5, -0.5)'
  const report = board.executeCommands(['A=(0,0)', 'B=(3,-1)', 'O=Midpoint(A,B)'], 'geometry')
  assert.equal(report.objects[0].value, '(0, 0)')
  assert.equal(report.objects[2].command, 'Midpoint[A, B]')
  assert.equal(report.objects[2].value, '(1.5, -0.5)')
  assert.equal(report.results[2].value, '(1.5, -0.5)')
})

test('missing object arguments fail before evaluation without treating variables or text as references', async () => {
  const { fake } = await mount()
  fake.evalCommand('f=1')
  const report = board.executeCommands(['P=Intersect(f,g)', 'Q=Point(g)'], 'graphing')
  assert.match(report.results[0].error, /对象 g 还不存在/)
  assert.equal(report.results[1].status, 'skipped')
  assert.deepEqual(fake.getAllObjectNames(), ['f'])
  assert.match(board.executeCommands(['l=Line(foo_1,bar2)'], 'geometry').results[0].error, /foo_1、bar2/)
  assert.match(board.executeCommands(['P=Intersect(f,g,(0,0))'], 'graphing').results[0].error, /对象 g 还不存在/)
  const valid = board.executeCommands(['a=sin(pi/2)', 'b=Sequence(i^2,i,1,4)', 't=Text("Intersect(f,g) 角(", (0,0))',
    'd=Integral(f,x,0,1)', 'A=(0,0)', 'rings=Sequence(Circle(A,r),r,1,4)'], 'graphing')
  assert.ok(valid.results.every(r => r.status === 'ok'), JSON.stringify(valid.results))
})

test('3D paths accept both GeoGebra spellings and reject missing points before drawing', async () => {
  const { fake } = await mount(undefined, '3d')
  for (const point of ['P=(2,2,4)', 'Q=(1,1,1)', 'R=(0.5,0.5,0.25)']) fake.evalCommand(point)
  const report = board.executeCommands(['path=Polyline(P,Q,R)', 'p=PolyLine(P,R)'], '3d')
  assert.deepEqual(report.results.map(r => r.status), ['ok', 'ok'])
  const bad = board.executeCommands(['bad=Polyline(P,missing,R)'], '3d')
  assert.match(bad.results[0].error, /missing/)
  assert.ok(!fake.getAllObjectNames().includes('bad'))
})

test('3D measurement arithmetic accepts existing numbers without creating sliders or replacing geometry', async () => {
  const { fake } = await mount(undefined, '3d')
  for (const command of ['vcheck=3', 'areaOAM=2.25', 'A=(1,2,3)']) fake.evalCommand(command)
  fake.getObjectType = name => name === 'A' ? 'point3d' : 'numeric'
  const report = board.executeCommands(['ratio=vcheck/areaOAM', 'scaled=(2*ratio+vcheck)/3'], '3d')
  assert.ok(report.results.every(result => result.status === 'ok'), JSON.stringify(report.results))
  for (const command of ['r=vcheck/missing', 'r=A/2', 'A=vcheck/2', 'r=vcheck+Delete(A)',
    'r=vcheck;Delete(A)', 'r=Normal(0,1,vcheck,true)', 'r=2+2', 'r=(1,2)']) {
    assert.equal(board.executeCommands([command], '3d').results[0].status, 'failed', command)
  }
  assert.equal(fake.getCommandString('A'), 'A=(1,2,3)')
  assert.equal(fake.getAllObjectNames().includes('r'), false)
})

test('drawing controls use validated API calls, including on command replay', async () => {
  const { fake } = await mount()
  const calls = []
  for (const name of ['setLineStyle', 'setLineThickness', 'setColor', 'setCaption', 'setLabelStyle', 'setLabelVisible', 'setAnimating', 'startAnimation']) {
    fake[name] = (...args) => calls.push([name, ...args])
  }
  fake.evalCommand('s=1')
  fake.evalCommand('P=1')
  const commands = ['SetLineStyle(s,2)', 'SetColor(s,"#3366ff")', 'SetLineThickness(s,4)',
    'SetCaption(s,"边长, %v")', 'ShowLabel(s,true)', 'StartAnimation(P,true)', 'StartAnimation(P,false)']
  const report = board.restoreCommands(commands, '3d')
  assert.ok(report.results.every(r => r.status === 'ok'), JSON.stringify(report.results))
  assert.deepEqual(calls, [
    ['setLineStyle','s',2], ['setColor','s',51,102,255], ['setLineThickness','s',4],
    ['setCaption','s','边长, %v'], ['setLabelStyle','s',3], ['setLabelVisible','s',true],
    ['setAnimating','P',true], ['startAnimation'], ['setAnimating','P',false],
  ])
  calls.length = 0
  for (const invalid of ['SetLineStyle(s,5)', 'SetLineThickness(s,0)', 'SetColor(s,256,0,0)', 'SetColor(s,1,0)',
    'SetCaption(s,123)', 'ShowLabel(s,yes)', 'StartAnimation(noSuchPoint,true)']) {
    const result = board.executeCommands([invalid, 'A=(1,2)'], 'geometry')
    assert.deepEqual(result.results.map(item => item.status), ['failed','skipped'])
    assert.match(result.results[0].error, /对象|参数/)
  }
  assert.equal(board.executeCommands(['SetLineStyle(s,2)'], 'scientific').results[0].status, 'failed')
  assert.deepEqual(calls, [])
  fake.isAnimating = () => false
  assert.match(board.executeCommands(['StartAnimation(P,true)'], 'geometry').results[0].error, /动点/)
  assert.deepEqual(calls, [['setAnimating','P',true]])
})

test('fit uses visible geometry and canvas dimensions, never the previous viewport', async () => {
  const { fake } = await mount()
  let bounds
  const points = { A: [0, 0], B: [10, 5], C: [1e11, 2e11], D: [NaN, NaN] }
  fake.getObjectType = () => 'point'
  fake.getVisible = name => name !== 'C'
  fake.getXcoord = name => points[name][0]
  fake.getYcoord = name => points[name][1]
  let width = 100
  fake.getViewProperties = () => JSON.stringify({ width, height: 50, xMin: -5e11, yMin: -1e11, invXscale: 1e10, invYscale: 1e10 })
  fake.setCoordSystem = (...args) => { bounds = args }
  board.fitBoard()
  assert.equal(bounds, undefined)
  for (const [name, coords] of Object.entries(points)) fake.evalCommand(name + '=(' + coords + ')')
  for (let i = 0; i < 5; i++) {
    board.fitBoard()
    assert.deepEqual(bounds, [-1, 11, -.5, 5.5])
  }
  width = 50
  points.B = [20, 4]
  board.fitBoard()
  assert.deepEqual(bounds, [-2, 22, -10, 14])
})

test('3D fits use the construction, including height, without sampling the previous viewport', async () => {
  const { fake } = await mount(undefined, '3d')
  const points = { P: [-2.6, 1.5, 4.391], O: [0, 0, 0], H: [1e12, 0, 0], U: [0, 0, NaN] }
  fake.getAllObjectNames = () => ['f', ...Object.keys(points)]
  fake.getObjectType = name => name === 'f' ? 'multivariablefunction' : 'point'
  fake.getVisible = name => name !== 'H'
  fake.getXcoord = name => points[name][0]
  fake.getYcoord = name => points[name][1]
  fake.getZcoord = name => points[name][2]
  fake.showAllObjects = () => assert.fail('showAllObjects expands unbounded surfaces on every fit')
  let box
  fake.setCoordSystem = (...args) => { box = args }
  board.fitBoard()
  const first = box
  assert.equal(box[6], false)
  for (const [i, value] of points.P.entries()) {
    assert.ok(box[2 * i] < Math.min(0, value) && box[2 * i + 1] > Math.max(0, value))
    assert.ok(box[2 * i + 1] - box[2 * i] < 12)
  }
  for (let i = 0; i < 10; ++i) board.fitBoard()
  assert.deepEqual(box, first)
  points.P[2] = 30
  board.fitBoard()
  assert.ok(box[5] > 30)
  fake.getAllObjectNames = () => ['f']
  board.fitBoard()
  assert.ok(box[4] < 0 && box[5] > 0 && box[5] < 10)
  fake.getAllObjectNames = () => ['H', 'U']
  box = undefined
  board.fitBoard()
  assert.equal(box, undefined)
})

test('unmarked 3D quadratics, planes and spheres stay near their own coordinates', async () => {
  const { fake } = await mount(undefined, '3d')
  let box
  fake.getAllObjectNames = () => ['f']
  fake.setCoordSystem = (...args) => { box = args }
  fake.getObjectType = () => 'multivariablefunction'
  fake.getValue = expression => {
    const [x, y] = expression.slice(2, -1).split(',').map(Number)
    return (x - 12) ** 2 + (y + 5) ** 2 + 20
  }
  board.fitBoard()
  assert.ok(box[0] < 12 && box[1] > 12 && box[2] < -5 && box[3] > -5)
  assert.ok(box[4] < 20 && box[5] > 20 && box[5] - box[4] < 12)
  fake.getValue = expression => ({ x: 15, y: 20, z: 25, R: 7 })[expression[0]]
  for (const type of ['plane', 'sphere']) {
    fake.getObjectType = () => type
    board.fitBoard()
    for (const [i, center] of [15, 20, 25].entries()) {
      const radius = type === 'sphere' ? 7 : 0
      assert.ok(box[i * 2] < center - radius && box[i * 2 + 1] > center + radius)
    }
  }
})

test('repeated fits of a function and its intersections stay centered after zooming', async () => {
  const { fake } = await mount(undefined, 'graphing')
  const types = { f: 'function', g: 'line', A: 'point', B: 'point' }
  fake.getAllObjectNames = () => Object.keys(types)
  fake.getObjectType = name => types[name]
  fake.getXcoord = fake.getYcoord = name => name === 'A' ? -1 : 2
  fake.getValue = expression => ({ 'g(0.5)': .5, 'f(0.5)': -1.75, 'x(Extremum(f,-1,2))': 0, 'f(0)': -2 })[expression] ?? NaN
  fake.showAllObjects = () => assert.fail('unbounded functions cannot be fitted from the old viewport')
  let view = { width: 600, height: 400, xMin: -5e11, yMin: -1e11, invXscale: 1e9, invYscale: 1e9 }
  fake.getViewProperties = () => JSON.stringify(view)
  fake.setCoordSystem = (xMin, xMax, yMin, yMax) => {
    view = { ...view, xMin, yMin, invXscale: (xMax - xMin) / view.width, invYscale: (yMax - yMin) / view.height }
  }
  board.fitBoard()
  const first = view
  assert.ok(first.xMin < -2 && first.yMin < -2 && first.yMin > -4)
  assert.ok(Math.abs(first.invXscale - first.invYscale) < 1e-10)
  for (let i = 0; i < 6; i++) board.fitBoard()
  assert.deepEqual(view, first)
  view = { ...view, xMin: 50, yMin: 60, invXscale: .001, invYscale: .001 }
  board.fitBoard()
  assert.deepEqual(view, first)
})

test('fit skips a pole at the center instead of looking for an extremum across it', async () => {
  const { fake } = await mount(undefined, 'graphing')
  fake.getAllObjectNames = () => ['f']
  fake.getObjectType = () => 'function'
  fake.getViewProperties = () => JSON.stringify({ width: 600, height: 400 })
  const queries = []
  fake.getValue = expression => {
    queries.push(expression)
    return expression === 'f(0)' ? Infinity : 1
  }
  let bounds
  fake.setCoordSystem = (...args) => { bounds = args }
  board.fitBoard()
  assert.equal(queries.some(query => query.includes('Extremum')), false)
  assert.ok(bounds.every(Number.isFinite))
  assert.ok(bounds[0] < 0 && bounds[1] > 1 && bounds[2] < 0 && bounds[3] > 1)
})

test('executeCommands surfaces warnings when a valid command produces an undefined value', async () => {
  const { fake } = await mount()
  fake.getValueString = name => name === 'P' ? 'P = ?' : `${name} = 1`
  const report = board.executeCommands(['P = Intersect(x^2 + 1, 0)'], 'geometry')
  assert.equal(report.results[0].status, 'ok')
  assert.equal(report.warnings?.length, 1)
  assert.match(report.warnings[0], /未定义/)
  assert.match(report.hint, /未定义/)
})
