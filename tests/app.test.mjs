import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { afterEach, test } from 'node:test'
import { Window } from 'happy-dom'
import { loadTs } from './load-ts.mjs'

const emptyXml = '<geogebra><construction/></geogebra>'
const mocks = {
  './share.css': '',
  './AccountBar': 'export const AccountBar = props => props.children',
  './CommandPalette': 'export const registerPaletteActions = () => {}',
  './QuestionTools': `
    export const QuestionTools = props => {
      const wrap = document.createElement('div')
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = '模拟传图'
      btn.onclick = () => props.attach([
        new File(['x'], 'q1.jpg', { type: 'image/jpeg' }),
        new File(['y'], 'q2.jpg', { type: 'image/jpeg' }),
        new File(['已知 x^2-1=0'], 'note.txt', { type: 'text/plain' }),
      ])
      wrap.append(btn)
      return wrap
    }
  `,
  './attachments': `
    export const MAX_ATTACHMENTS = 6
    export const MAX_IMAGES = 6
    export const formatFileSize = bytes => bytes + ' B'
    export const countAttachmentImages = items => items.filter(item => item.kind === 'image').length
    let seq = 0
    export const prepareAttachment = async file => {
      if (file.type.startsWith('image/')) {
        return { id: 'att-' + (++seq), kind: 'image', name: file.name, size: file.size || 10, dataUrl: 'data:image/jpeg;base64,/9j/' + seq + 'Q==' }
      }
      return { id: 'att-' + (++seq), kind: 'text', name: file.name, size: file.size || 12, badge: 'TXT', text: await file.text() }
    }
    export const buildAttachmentPayload = (items, input) => {
      const displayText = input.trim() || '请识别附件中的数学题。'
      const images = items.filter(item => item.kind === 'image').map(item => item.dataUrl)
      const docs = items.filter(item => item.kind !== 'image').map(item => '[附件文件：' + item.name + ']\\n' + item.text)
      return { displayText, promptText: docs.length ? displayText + '\\n\\n' + docs.join('\\n\\n') : displayText, images }
    }
  `,
  './markdown': 'export const renderMarkdown = text => text',
  'solid-transition-group': 'export const TransitionGroup = props => props.children',
  './pb': `
    import { createSignal } from 'solid-js'
    const state = globalThis.__testState
    const [user, setUser] = createSignal(state.user)
    const listeners = new Set()
    export const authUser = user
    export const loggedIn = () => Boolean(user())
    export const authToken = () => user()?.id || ''
    export const pb = {
      authStore: {
        get isValid() { return Boolean(user()) },
        get record() { return user() },
        get token() { return user()?.id || '' },
        onChange: callback => { listeners.add(callback); return () => listeners.delete(callback) },
        save: (token, record) => state.changeUser(record),
      },
      collection: name => ({
        update: async (id, patch) => {
          if (name === 'sessions') (state.sessionUpdates ||= []).push({ id, ...patch })
          return { ...user(), ...patch }
        },
      }),
    }
    state.changeUser = value => { state.user = value; setUser(value); for (const listener of listeners) listener() }
  `,
  './api': `
    const state = globalThis.__testState
    export const downloadJson = () => {}
    export const sessionExport = item => item
    export const sessionsChanged = () => {}
    export const blankCloud = mode => ({ id: null, name: '', mode, messages: [], input: '', report: null })
    export const fetchModels = async () => [{ id: 'test', label: 'Test', gateway: false }]
    export const generateCloudSessionTitle = async (prompt, reply, mode) => state.titleHook ? state.titleHook(prompt, reply, mode) : ''
    export const readableError = (error, fallback) => error?.message || fallback
    export const latestCloudSession = async mode => {
      const owner = state.user?.id
      if (state.loadHook) return state.loadHook(owner, mode)
      return structuredClone(state.cloud[owner]?.[mode] || blankCloud(mode))
    }
    export const loadCloudSession = async id => Object.values(state.cloud[state.user?.id] || {}).find(slot => slot.id === id)
    export const saveCloudSession = async (slot, messages, report, owner = state.user?.id) => {
      state.saves.push(structuredClone({ owner, slot, messages, report }))
      if (state.failSave) throw new Error('offline')
      if (state.saveHook) return state.saveHook(slot)
      const saved = { ...slot, id: slot.id || 'created-' + owner, name: slot.name || 'Saved', messages, report }
      ;(state.cloud[owner] ||= {})[slot.mode] = structuredClone(saved)
      return { id: saved.id, name: saved.name }
    }
  `,
  './chat': `
    const state = globalThis.__testState
    export const fetchLlmStatus = async () => ({ configured: true, model: 'test' })
    export const hasFailure = report => Boolean(report?.results.some(item => item.status === 'failed'))
    export const runTurn = options => new Promise((resolve, reject) => {
      state.turns.push({ ...options, resolve, reject })
      options.signal.addEventListener('abort', () => {
        if (state.rejectOnAbort) reject(new DOMException('Aborted', 'AbortError'))
      }, { once: true })
    })
  `,
  './board': `
    const state = globalThis.__testState
    export const mountBoard = async (host, options) => { state.xml = ${JSON.stringify(emptyXml)}; state.mounts.push(options.appName) }
    export const thumbnail = async () => undefined
    export const exportPng = () => ''
    export const exportSvg = () => ''
    export const fitBoard = () => {}
    export const scheduleFit = () => { state.fits = (state.fits || 0) + 1 }
    export const unmountBoard = () => { state.boardListeners.clear() }
    export const captureBoard = () => state.xml
    export const getApi = () => ({})
    export const restoreBoard = xml => { state.xml = xml; state.restores.push(xml) }
    export const listObjects = () => []
    export const onBoardChange = callback => { state.boardListeners.add(callback); return () => state.boardListeners.delete(callback) }
    export const resetBoard = () => { state.xml = ${JSON.stringify(emptyXml)} }
    export const resizeBoard = () => {}
    export const setCoordinateSystem = () => {}
    export const setKeyboardOnFocus = () => {}
    export const highlightObjects = () => {}
    export const visibleObjectNames = () => new Set()
    export const commandTargets = labels => labels
    export const executeCommands = commands => { state.replays.push(commands); return state.replayResult || { results: [], objects: [], hint: '' } }
    export const restoreCommands = executeCommands
  `,
}

let cleanup
let activeWindow

afterEach(async () => {
  cleanup?.()
  cleanup = undefined
  await activeWindow?.happyDOM.abort()
  activeWindow?.close()
  activeWindow = undefined
})

function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

async function waitFor(predicate, description = 'expected state') {
  const until = Date.now() + 3000
  while (!predicate()) {
    if (Date.now() > until) throw new Error('Timed out waiting for ' + description)
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}

async function mount({ user = null, cloud = {}, storage, sessionId, draftId, initialMode, initialName, state: previousState } = {}) {
  const window = new Window({ url: sessionId ? `http://localhost/workspace?session=${sessionId}` : 'http://localhost/' })
  activeWindow = window
  for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLDivElement', 'HTMLTextAreaElement', 'Element', 'Node', 'Document', 'MutationObserver', 'ResizeObserver', 'localStorage', 'sessionStorage', 'CustomEvent', 'KeyboardEvent', 'Event']) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true })
  }
  globalThis.getComputedStyle = window.getComputedStyle.bind(window)
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)
  if (storage) for (const [key, value] of storage) localStorage.setItem(key, value)
  const state = previousState || { user, cloud, turns: [], saves: [], mounts: [], restores: [], replays: [], boardListeners: new Set(), xml: emptyXml, rejectOnAbort: true }
  globalThis.__testState = state
  const source = await readFile('src/App.tsx', 'utf8')
  const { App, render } = await loadTs('src/App.tsx', { mocks, source: source + '\nexport { render } from "solid-js/web"' })
  const host = document.createElement('div')
  document.body.append(host)
  cleanup = render(() => App({ sessionId, draftId, initialMode, initialName }), host)
  await waitFor(() => !document.querySelector('#composer-board-status'), 'board ready')
  return state
}

function button(text) {
  return [...document.querySelectorAll('button')].find(item => item.textContent.trim() === text)
}

async function submit(text, state) {
  const input = document.querySelector('textarea')
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  const index = state.turns.length
  document.querySelector('.conversation form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await waitFor(() => state.turns.length > index, 'model request')
  return state.turns[index]
}

function report(commands, failed = false) {
  return { results: commands.map((command, index) => ({ command, status: failed && index === commands.length - 1 ? 'failed' : 'ok', labels: [], error: null })), objects: [], hint: '' }
}

test('an unsent named draft stays local even when its board and input change', async () => {
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-a', initialMode: '3d', initialName: '空间练习' })
  const input = document.querySelector('textarea')
  input.value = '尚未发送'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  state.xml = '<geogebra><construction>local draft</construction></geogebra>'
  for (const listener of state.boardListeners) listener()
  await new Promise(resolve => setTimeout(resolve, 1200))
  assert.equal(state.saves.length, 0)
  const cached = JSON.parse(localStorage.getItem('aiggb.cloud.alice.draft.draft-a'))
  assert.equal(cached.input, '尚未发送')
  assert.equal(cached.name, '空间练习')
  assert.equal(cached.mode, '3d')
  assert.equal(cached.report.boardXml, state.xml)
})

test('a first save that finishes after leaving retains the saved id in its draft backup', async () => {
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-a', initialMode: 'geometry' })
  const pendingSave = deferred()
  state.saveHook = () => pendingSave.promise
  const turn = await submit('画一个三角形', state)
  turn.resolve('完成')
  await waitFor(() => state.saves.length === 1)
  cleanup()
  cleanup = undefined
  pendingSave.resolve({ id: 'saved-draft', name: '三角形' })
  await waitFor(() => JSON.parse(localStorage.getItem('aiggb.cloud.alice.draft.draft-a')).id === 'saved-draft')
  assert.equal(state.saves.length, 1)
  const snapshot = JSON.parse(localStorage.getItem('aiggb.cloud.alice.session.saved-draft'))
  assert.equal(snapshot.messages[0].content, '画一个三角形')
})

test('Escape releases the form immediately and a delayed old response cannot overwrite a new turn', async () => {
  const state = await mount()
  state.rejectOnAbort = false
  const first = await submit('first request', state)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
  document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }))
  await waitFor(() => !document.querySelector('textarea').disabled, 'Escape to release input')
  const second = await submit('second request', state)
  first.onText('old response')
  first.resolve('old response')
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.equal(document.querySelector('textarea').disabled, true, 'the old finally block must not release the new request')
  second.resolve('new response')
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.match(document.querySelector('.transcript').textContent, /new response/)
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /old response/)
})

test('the calculator log counts every attempt before reload and across a follow-up', async () => {
  const state = await mount({ user: { id: 'alice' }, initialMode: 'cas', draftId: 'draft-cas-count' })
  const count = () => document.querySelector('.log-count').textContent
  const first = await submit('first result', state)
  first.onReport(report(['a=2']))
  first.resolve('2')
  await waitFor(() => state.saves.length === 1)
  assert.equal(count(), '1 条记录')
  const second = await submit('then add three', state)
  second.onReport(report(['b=a+1', 'c=BAD()'], true))
  assert.equal(count(), '3 条记录')
  second.onReport(report(['c=b+2']))
  second.resolve('5')
  await waitFor(() => state.saves.length === 2)
  assert.equal(count(), '4 条记录')
})

test('finishing an explanation leaves manual zoom and explicit view changes alone', async () => {
  const state = await mount()
  const drawing = await submit('draw a point', state)
  drawing.onReport(report(['A=(0,0)']))
  assert.equal(state.fits, 1)
  drawing.resolve('done')
  await waitFor(() => !document.querySelector('textarea').disabled)
  const explanation = await submit('explain the point', state)
  explanation.resolve('the origin')
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.equal(state.fits, 1)
})

test('a command accepted by the calculator with an undefined value does not claim completion', async () => {
  const state = await mount({ initialMode: 'scientific' })
  const turn = await submit('divide by zero', state)
  const step = report(['r=1/0'])
  step.results[0].value = '?'
  turn.onReport(step)
  turn.resolve('undefined')
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.match(document.querySelector('.result-status').textContent, /未定义/)
})

test('an undo updates the original batch without leaving a phantom result or a copy-all action', async () => {
  const state = await mount()
  const turn = await submit('undo a point', state)
  const step = report(['A=(0,0)'])
  turn.onReport(step, 0)
  turn.onReport({ ...step, results: [{ ...step.results[0], status: 'rolledBack' }] }, 0)
  turn.resolve('undone')
  await waitFor(() => !document.querySelector('textarea').disabled)
  document.querySelector('.log-head').click()
  assert.equal(document.querySelectorAll('.log li').length, 1)
  assert.equal(document.querySelector('.log-status').textContent, '已撤销')
  assert.equal(document.querySelector('.log-copy-all'), null)
  assert.equal(document.querySelector('.result-status'), null)
})

test('full XML retains earlier turns, successful commands before correction, and manual edits on restore', async () => {
  const state = await mount()
  const first = await submit('create A and B', state)
  state.xml = '<geogebra><construction>A B</construction></geogebra>'
  first.onReport(report(['A=(0,0)', 'B=(1,0)']))
  first.resolve('points created')
  await waitFor(() => !document.querySelector('textarea').disabled)
  const second = await submit('add a segment and correct it', state)
  state.xml = '<geogebra><construction>A B segment</construction></geogebra>'
  second.onReport(report(['Segment(A,B)', 'BadCommand()'], true))
  state.xml = '<geogebra><construction>A B segment midpoint</construction></geogebra>'
  second.onReport(report(['Midpoint(A,B)']))
  second.resolve('corrected')
  await waitFor(() => !document.querySelector('textarea').disabled)
  document.querySelector(".log-head").click()
  const rounds = () => [...document.querySelectorAll('.log details')].map(node => node.textContent)
  assert.equal(rounds().length, 2)
  assert.match(rounds()[0], /第 2 轮.*Segment\(A,B\).*BadCommand.*失败.*Midpoint\(A,B\)/s)
  assert.match(rounds()[1], /第 1 轮.*A=\(0,0\).*B=\(1,0\)/s)
  const originalRounds = rounds()
  const manualXml = '<geogebra><construction>A B segment midpoint manual-drag</construction></geogebra>'
  state.xml = manualXml
  for (const listener of state.boardListeners) listener()
  button('3D').click()
  await waitFor(() => state.mounts.at(-1) === '3d' && !document.querySelector('textarea').disabled)
  button('几何').click()
  await waitFor(() => state.mounts.at(-1) === 'geometry' && !document.querySelector('textarea').disabled)
  assert.equal(state.xml, manualXml)
  assert.equal(state.restores.at(-1), manualXml)
  assert.equal(state.replays.length, 0, 'new snapshots must not rely on the latest command batch')
  assert.deepEqual(rounds(), originalRounds)
  assert.equal(localStorage.getItem('aiggb.sessions').split('manual-drag').length, 2, 'only the current board XML is stored')
})

test('failed cloud save survives mode switching and reload, then retry uploads the complete snapshot', async () => {
  const state = await mount({ user: { id: 'alice', name: 'Alice' } })
  state.failSave = true
  const turn = await submit('cloud draft', state)
  const xml = '<geogebra><construction>private draft</construction></geogebra>'
  state.xml = xml
  turn.onReport(report(['A=(0,0)']))
  turn.resolve('draft answer')
  await waitFor(() => button('重试同步') && !document.querySelector('textarea').disabled, 'failed sync retry')
  button('3D').click()
  await waitFor(() => state.mounts.at(-1) === '3d' && !document.querySelector('textarea').disabled)
  button('几何').click()
  await waitFor(() => state.xml === xml && !document.querySelector('textarea').disabled)
  const storage = Object.entries(localStorage)
  cleanup()
  cleanup = undefined
  await activeWindow.happyDOM.abort()
  activeWindow.close()
  const reloaded = await mount({ user: { id: 'alice', name: 'Alice' }, storage })
  assert.equal(reloaded.xml, xml)
  assert.match(document.querySelector('.transcript').textContent, /draft answer/)
  if (!document.querySelector('.log details')) document.querySelector('.log-head').click()
  assert.match(document.querySelector('.log details').textContent, /第 1 轮.*A=\(0,0\)/s)
  reloaded.failSave = false
  button('重试同步').click()
  await waitFor(() => reloaded.saves.length && !button('重试同步'))
  assert.equal(reloaded.saves.at(-1).report.boardXml, xml)
  assert.equal(reloaded.saves.at(-1).owner, 'alice')
})

test('opening and refitting a saved board does not create a pending copy or overwrite a newer tab', async () => {
  const xml = width => '<geogebra><gui><window width="' + width + '"/></gui><euclidianView><size width="' + width + '"/><coordSystem scale="' + width + '"/></euclidianView><construction>A</construction></geogebra>'
  const slot = { id: 'existing', mode: 'geometry', name: 'Triangle', messages: [], input: '', report: { ...report([]), boardXml: xml(800) } }
  const state = await mount({ user: { id: 'alice' }, sessionId: slot.id, cloud: { alice: { geometry: slot } } })
  state.xml = xml(380)
  for (const listener of state.boardListeners) listener()
  window.dispatchEvent(new Event('pagehide'))
  const key = 'aiggb.cloud.alice.session.existing'
  assert.equal(localStorage.getItem(key), null)
  const newer = JSON.stringify({ ...slot, input: 'unsent in another tab' })
  localStorage.setItem(key, newer)
  cleanup()
  cleanup = undefined
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(state.saves.length, 0)
  assert.equal(localStorage.getItem(key), newer)
})

test('changing only a probability interval survives leaving before the debounce expires', async () => {
  const xml = low => '<geogebra><probabilityCalculator><interval low="' + low + '"/></probabilityCalculator><construction/></geogebra>'
  const slot = { id: 'coin', mode: 'probability', name: 'Coin', messages: [], input: '', report: { ...report([]), boardXml: xml(4) } }
  const state = await mount({ user: { id: 'alice' }, sessionId: slot.id, cloud: { alice: { probability: slot } } })
  state.xml = xml(6)
  window.dispatchEvent(new Event('pagehide'))
  assert.equal(JSON.parse(localStorage.getItem('aiggb.cloud.alice.session.coin')).report.boardXml, xml(6))
})

test('a pending input timer never uploads an unanswered turn, and synced drafts keep only their link', async () => {
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-c', initialMode: 'geometry' })
  const turn = await submit('triangle', state)
  await new Promise(resolve => setTimeout(resolve, 950))
  assert.equal(state.saves.length, 0)
  turn.resolve('answer')
  await waitFor(() => JSON.parse(localStorage.getItem('aiggb.cloud.alice.draft.draft-c'))?.id === 'created-alice')
  assert.equal(state.saves.length, 1)
  assert.deepEqual(JSON.parse(localStorage.getItem('aiggb.cloud.alice.draft.draft-c')), { id: 'created-alice', mode: 'geometry' })
})

test('opening a named session restores its own board while a different session in the same mode is pending', async () => {
  const first = {
    id: 'first', name: 'First', mode: 'geometry', input: '',
    messages: [{ role: 'user', content: 'first conversation' }],
    report: { ...report([]), boardXml: '<geogebra><construction>first board</construction></geogebra>' },
  }
  const second = {
    id: 'second', name: 'Second', mode: 'geometry', input: 'second draft',
    messages: [{ role: 'user', content: 'second conversation' }],
    report: { ...report([]), boardXml: '<geogebra><construction>second board</construction></geogebra>' },
  }
  const state = await mount({
    user: { id: 'alice' },
    cloud: { alice: { geometry: first, second } },
    storage: [['aiggb.cloud.alice.geometry', JSON.stringify(first)]],
    sessionId: 'second',
  })
  assert.equal(state.xml, second.report.boardXml)
  assert.match(document.querySelector('.transcript').textContent, /second conversation/)
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /first conversation/)
  assert.equal(document.querySelector('textarea').value, second.input)
  assert.equal(button('重试同步'), undefined)
})

test('switching account clears all modes and ignores the previous account model callbacks', async () => {
  const state = await mount({ user: { id: 'alice', name: 'Alice' } })
  state.rejectOnAbort = false
  const alice = await submit('alice secret', state)
  state.changeUser({ id: 'bob', name: 'Bob' })
  await waitFor(() => !document.querySelector('textarea').disabled)
  alice.onText('alice late answer')
  alice.onReport(report(['PrivateAliceObject=(0,0)']))
  alice.resolve('alice late answer')
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /alice/)
  assert.equal(state.saves.some(item => item.owner === 'bob' && item.messages.some(message => message.content.includes('alice'))), false)
  const bob = await submit('bob question', state)
  bob.resolve('bob answer')
  await waitFor(() => document.body.textContent.includes('bob answer'))
})

test('Escape preserves a partial answer and the already executed construction', async () => {
  const state = await mount()
  const turn = await submit('partial request', state)
  assert.equal(button('停止').getAttribute('aria-keyshortcuts'), 'Escape')
  const xml = '<geogebra><construction>already executed</construction></geogebra>'
  state.xml = xml
  turn.onReport(report(['A=(0,0)']))
  turn.onText('partial explanation')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
  document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }))
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.match(document.querySelector('.transcript').textContent, /partial explanation/)
  const saved = JSON.parse(localStorage.getItem('aiggb.sessions')).geometry
  assert.equal(saved.report.boardXml, xml)
  assert.equal(saved.messages.at(-1).content, 'partial explanation')
  assert.equal(saved.messages.at(-1).interruption, 'stopped')
  assert.match(document.querySelector('.transcript').textContent, /已停止生成/)
  button('重新编辑原题').click()
  assert.equal(document.querySelector('textarea').value, 'partial request')
  assert.equal(state.turns.length, 1)
  assert.ok(button('重新编辑原题').disabled)
  if (!document.querySelector('.log details')) document.querySelector('.log-head').click()
  assert.match(document.querySelector('.log details').textContent, /第 1 轮.*A=\(0,0\)/s)
})

test('a disconnect before the first token leaves an editable question and no copyable empty reply', async () => {
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-error' })
  const turn = await submit('find the roots', state)
  turn.reject(new TypeError('Failed to fetch'))
  await waitFor(() => state.saves.length === 1)
  const reply = state.saves[0].messages.at(-1)
  assert.equal(reply.interruption, 'failed')
  assert.equal(reply.content, '')
  assert.match(document.body.textContent, /网络.*重新编辑原题/)
  assert.doesNotMatch(document.body.textContent, /Failed to fetch/)
  assert.match(document.querySelector('.transcript').textContent, /回答中断/)
  assert.equal(document.querySelector('[aria-label="复制解答"]'), null)
  button('重新编辑原题').click()
  assert.equal(document.querySelector('textarea').value, 'find the roots')
})

test('a disconnect after a tool call preserves the result and does not blame the image', async () => {
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-step' })
  button('模拟传图').click()
  await waitFor(() => document.querySelectorAll('.composer .attachment-tile').length === 3)
  const turn = await submit('draw a point', state)
  turn.onReport(report(['A=(0,0)']))
  turn.reject(new TypeError('NetworkError when attempting to fetch resource.'))
  await waitFor(() => state.saves.length === 1)
  assert.equal(state.saves[0].report.results[0].command, 'A=(0,0)')
  assert.match(document.body.textContent, /网络.*保留.*继续提问/)
  assert.doesNotMatch(document.body.textContent, /识图失败|NetworkError/)
})

test('a late mode load from the old account cannot replace the new account workspace', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const oldLoad = deferred()
  state.loadHook = (owner, mode) => owner === 'alice'
    ? oldLoad.promise
    : { id: 'bob-session', name: 'Bob only', mode, messages: [{ role: 'user', content: 'bob data' }], input: '', report: { results: [], objects: [], hint: '', boardXml: '<geogebra><construction>bob</construction></geogebra>' } }
  button('3D').click()
  await waitFor(() => document.querySelector('textarea').disabled)
  state.changeUser({ id: 'bob' })
  await waitFor(() => !document.querySelector('textarea').disabled)
  const bobXml = state.xml
  oldLoad.resolve({ id: 'alice-session', name: 'Alice secret', mode: '3d', messages: [{ role: 'user', content: 'alice data' }], input: '', report: null })
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.equal(state.xml, bobXml)
  assert.match(document.querySelector('.transcript').textContent, /bob data/)
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /alice/)
})

test('a drag immediately before account switch is backed up under the previous owner', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const xml = '<geogebra><construction>alice unsaved drag</construction></geogebra>'
  state.xml = xml
  for (const listener of state.boardListeners) listener()
  state.changeUser({ id: 'bob' })
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.notEqual(state.xml, xml)
  state.changeUser({ id: 'alice' })
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.equal(state.xml, xml)
  assert.equal(JSON.parse(localStorage.getItem('aiggb.cloud.alice.geometry')).report.boardXml, xml)
})

test('an in-flight save cannot mark newer manual changes as synchronized', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const save = deferred()
  state.saveHook = () => save.promise
  const turn = await submit('first saved construction', state)
  state.xml = '<geogebra><construction>first</construction></geogebra>'
  turn.onReport(report(['A=(0,0)']))
  turn.resolve('first answer')
  await waitFor(() => state.saves.length === 1 && !document.querySelector('textarea').disabled)
  const latestXml = '<geogebra><construction>new manual change</construction></geogebra>'
  state.xml = latestXml
  for (const listener of state.boardListeners) listener()
  await waitFor(() => JSON.parse(localStorage.getItem('aiggb.cloud.alice.geometry'))?.report.boardXml === latestXml)
  state.saveHook = undefined
  save.resolve({ id: 'saved-alice', name: 'Saved' })
  await waitFor(() => state.saves.length === 2 && !localStorage.getItem('aiggb.cloud.alice.geometry'), 'newer revision to save')
  assert.equal(state.saves[1].slot.id, 'saved-alice', 'retry must update the newly created cloud record')
  assert.equal(state.saves[1].report.boardXml, latestXml)
  assert.equal(localStorage.getItem('aiggb.cloud.alice.geometry'), null)
})

test('rapid mode switches ignore an older duplicate cloud load after the newer load has been edited', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const older = deferred()
  const newer = deferred()
  let loads = 0
  state.loadHook = (owner, mode) => mode === '3d'
    ? (++loads === 1 ? older.promise : newer.promise)
    : { id: null, name: '', mode, messages: [], input: '', report: null }
  button('3D').click()
  button('概率').click()
  button('3D').click()
  assert.equal(loads, 2)
  newer.resolve({ id: 'newer', name: 'Newer', mode: '3d', messages: [{ role: 'user', content: 'newer conversation' }], input: '', report: { ...report([]), boardXml: '<geogebra><construction>newer</construction></geogebra>' } })
  await waitFor(() => !document.querySelector('#composer-board-status'))
  const editedXml = '<geogebra><construction>edited newer board</construction></geogebra>'
  state.xml = editedXml
  for (const listener of state.boardListeners) listener()
  older.resolve({ id: 'older', name: 'Older', mode: '3d', messages: [{ role: 'user', content: 'stale conversation' }], input: '', report: { ...report([]), boardXml: '<geogebra><construction>stale board</construction></geogebra>' } })
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.equal(state.xml, editedXml)
  assert.match(document.querySelector('.transcript').textContent, /newer conversation/)
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /stale conversation/)
  const input = document.querySelector('textarea')
  input.value = 'edited newer draft'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  const turn = await submit('continue newer conversation', state)
  assert.equal(turn.messages[0].content, 'newer conversation')
  turn.resolve('newer result')
  await waitFor(() => !document.querySelector('textarea').disabled)
})

test('a failed legacy restore offers a clean restart and allows another request', async () => {
  const legacy = { messages: [{ role: 'user', content: 'legacy request' }], input: '', report: report(['Segment(A,B)']) }
  const state = await mount({ storage: [['aiggb.sessions', JSON.stringify({ '3d': legacy })]] })
  state.replayResult = { results: [{ command: 'Segment(A,B)', status: 'failed', labels: [], error: 'missing A and B' }], objects: [], hint: '' }
  button('3D').click()
  await waitFor(() => button('清空并重新开始'), 'legacy recovery action')
  assert.equal(document.querySelector('textarea').disabled, false)
  assert.equal(document.querySelector('.conversation button[type=submit]').disabled, true)
  assert.match(document.querySelector('.board-state').textContent, /未能完整恢复/)
  state.replayResult = undefined
  const mounts = state.mounts.length
  button('清空并重新开始').click()
  button('确认清空').click()
  await waitFor(() => state.mounts.length > mounts && !document.querySelector('#composer-board-status'))
  assert.equal(state.xml, emptyXml)
  assert.doesNotMatch(document.querySelector('.transcript').textContent, /legacy request/)
  const turn = await submit('new construction after recovery', state)
  turn.resolve('recovered successfully')
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.match(document.querySelector('.transcript').textContent, /recovered successfully/)
})

test('a late save failure stays with its board until that board is retried', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const save = deferred()
  state.saveHook = () => save.promise
  const turn = await submit('draw a triangle', state)
  turn.resolve('answer')
  await waitFor(() => state.saves.length === 1)
  button('3D').click()
  await waitFor(() => state.mounts.at(-1) === '3d' && !document.querySelector('#composer-board-status'))
  assert.equal(document.querySelector('.rename-trigger').disabled, false, 'the 3D board is idle')
  save.reject(new Error('geometry offline'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(document.querySelector('.sync-note')?.textContent, undefined)
  assert.equal(button('重试同步'), undefined)
  button('几何').click()
  await waitFor(() => state.mounts.at(-1) === 'geometry' && !document.querySelector('#composer-board-status'))
  assert.match(document.querySelector('.sync-note').textContent, /geometry offline/)
  state.saveHook = undefined
  button('重试同步').click()
  await waitFor(() => state.saves.length === 2 && !button('重试同步'))
  assert.equal(state.saves[1].slot.mode, 'geometry')
  assert.equal(document.querySelector('.sync-note')?.textContent, undefined)
})

test('a successful upload cannot hide a failed local backup update', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const save = deferred()
  state.saveHook = () => save.promise
  const turn = await submit('draw a triangle', state)
  turn.resolve('answer')
  await waitFor(() => state.saves.length === 1)
  const original = globalThis.localStorage
  globalThis.localStorage = {
    setItem: original.setItem.bind(original),
    getItem: original.getItem.bind(original),
    removeItem() { throw new Error('storage unavailable') },
  }
  try {
    save.resolve({ id: 'saved', name: 'Saved' })
    await waitFor(() => !document.querySelector('.rename-trigger').disabled)
    assert.match(document.querySelector('.sync-note')?.textContent || '', /本机.*失败/)
    assert.equal(button('重试同步'), undefined)
  } finally {
    globalThis.localStorage = original
  }
})

test('successful automatic sync does not show a retry button while editing', async () => {
  const state = await mount({ user: { id: 'alice' } })
  const save = deferred()
  state.saveHook = () => save.promise
  const turn = await submit('ordinary edit', state)
  turn.resolve('answer')
  await waitFor(() => state.saves.length === 1)
  assert.equal(button('重试同步'), undefined)
  assert.equal(button('同步中…'), undefined)
  save.resolve({ id: 'saved', name: 'Saved' })
  await waitFor(() => !localStorage.getItem('aiggb.cloud.alice.geometry'))
  assert.doesNotMatch(document.body.textContent, /已同步到云端|有新的修改待同步|本机草稿 ·|登录会话 ·/)
  assert.equal(button('重试同步'), undefined)
})

test('thinking progress streams live, collapses on answer, and persists reasoning with duration', async () => {
  const state = await mount()
  const toggle = button('深度思考')
  assert.equal(toggle.getAttribute('aria-pressed'), 'true')
  const turn = await submit('证明勾股定理', state)
  assert.equal(turn.thinking, true)
  turn.onReasoning('第一步构造直角三角形。')
  turn.onActivity({ phase: 'tool', label: '正在执行第 1 步作图（2 条命令）…', steps: ['第 1 步：执行 2 条命令（全部成功）'] })
  await waitFor(() => document.querySelector('.thinking-box.is-live')?.textContent.includes('第一步构造直角三角形'))
  assert.equal(document.querySelector('.thinking-box.is-live').open, true)
  turn.onText('最终解答：由面积法可得。')
  await waitFor(() => document.querySelector('.thinking-box.is-live')?.open === false)
  turn.onFinish({ reasoning: '第一步构造直角三角形。', durationMs: 4200, steps: ['第 1 步：执行 2 条命令（全部成功）'] })
  turn.resolve('最终解答：由面积法可得。')
  await waitFor(() => !document.querySelector('textarea').disabled)
  const completed = document.querySelector('.thinking-box')
  assert.equal(completed.open, false)
  assert.match(completed.querySelector('summary').textContent, /思考过程.*工作 4\.2 秒/)
  const saved = JSON.parse(localStorage.getItem('aiggb.sessions')).geometry.messages.at(-1)
  assert.equal(saved.reasoning, '第一步构造直角三角形。')
  assert.equal(saved.durationMs, 4200)
})

test('multiple attachments send only with the current turn, render in the user bubble in memory, support removal and preview, and never persist base64', async () => {
  const state = await mount()
  const toggle = button('深度思考')
  toggle.click()
  assert.equal(toggle.getAttribute('aria-pressed'), 'false')
  button('模拟传图').click()
  await waitFor(() => document.querySelectorAll('.composer .attachment-tile').length === 3, 'three attachment cards')
  assert.equal(document.querySelector('.composer').textContent.includes('随本轮发送'), false)
  assert.equal(document.querySelector('.composer').textContent.includes('移除'), false)

  // Remove the second image via its top-right × button.
  document.querySelector('button[aria-label="删除 q2.jpg"]').click()
  await waitFor(() => document.querySelectorAll('.composer .attachment-tile').length === 2, 'remaining two cards')

  // Open and close the preview modal on an image tile.
  document.querySelector('.composer button[aria-label="查看图片：q1.jpg"]').click()
  await waitFor(() => document.querySelector('.attachment-modal[open] .attachment-modal-img'), 'open image modal')
  document.querySelector('.attachment-modal-close').click()
  await waitFor(() => !document.querySelector('.attachment-modal[open]'), 'closed image modal')

  const first = await submit('请看这道题', state)
  assert.equal(first.thinking, false)
  assert.equal(first.messages[0].images.length, 1)
  assert.match(first.messages[0].content, /请看这道题/)
  assert.match(first.messages[0].content, /已知 x\^2-1=0/)
  // Composer attachments are cleared immediately, while the sent user bubble displays them in memory.
  assert.equal(document.querySelectorAll('.composer .attachment-tile').length, 0)
  assert.equal(document.querySelectorAll('.message-list .user .attachment-tile').length, 2)
  first.resolve('已知三角形 ABC…')
  await waitFor(() => !document.querySelector('textarea').disabled)
  assert.equal(localStorage.getItem('aiggb.sessions').includes('base64'), false, 'base64 image must not bloat storage')
  assert.equal(localStorage.getItem('aiggb.sessions').includes('已知 x^2-1=0'), false, 'raw file content must not bloat storage')
  assert.equal(JSON.parse(localStorage.getItem('aiggb.sessions')).geometry.messages[0].attachmentCount, 2)
  assert.equal(document.querySelector('.attachment.session-image'), null)

  // Follow-up turn does not re-send previous turn images.
  const second = await submit('第二步为什么这样做？', state)
  assert.equal(second.messages[0].images, undefined)
  assert.equal(second.messages[0].image, undefined)
  assert.equal(second.messages[2].images, undefined)
  second.resolve('因为相似三角形。')
  await waitFor(() => !document.querySelector('textarea').disabled)
})

test('unnamed new cloud sessions generate an AI title in the background without overwriting named drafts', async () => {
  const titleRequests = []
  const state = await mount({ user: { id: 'alice' }, draftId: 'draft-unnamed', initialMode: 'geometry' })
  state.titleHook = async (prompt, reply, mode) => {
    titleRequests.push({ prompt, reply, mode })
    return '三角形外接圆作图'
  }
  const turn = await submit('请帮我画一个锐角三角形及其外接圆', state)
  turn.resolve('已绘制三角形及外接圆。')
  await waitFor(() => state.sessionUpdates?.some(item => item.name === '三角形外接圆作图'), 'AI title update')
  assert.equal(titleRequests.length, 1)
  assert.equal(titleRequests[0].mode, 'geometry')
  assert.match(document.querySelector('.session-name').textContent, /三角形外接圆作图/)

  // A draft with an explicit initialName must not invoke AI auto-title.
  cleanup()
  cleanup = undefined
  await activeWindow.happyDOM.abort()
  activeWindow.close()
  const named = await mount({ user: { id: 'alice' }, draftId: 'draft-named', initialMode: 'geometry', initialName: '期末复习题' })
  let called = false
  named.titleHook = async () => { called = true; return '不该覆盖' }
  const turn2 = await submit('画一条直线', named)
  turn2.resolve('已画直线。')
  await waitFor(() => named.saves.length === 1 && !document.querySelector('textarea').disabled)
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.equal(called, false)
})
