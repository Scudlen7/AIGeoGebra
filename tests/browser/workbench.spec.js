import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

const owner = { id: 'workbench-user', name: '测试用户', model: 'test', collectionId: 'users', collectionName: 'users' }
const token = `x.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.x`
const auth = { token, record: owner }
const xml = (label) => `<geogebra><construction><element label="${label}"/></construction></geogebra>`

async function mockServices(page, { showUsageReminder = false } = {}) {
  await page.addInitScript(() => localStorage.setItem('aiggb.onboarded', '1'))
  if (!showUsageReminder) {
    await page.addInitScript((id) => {
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format()
      localStorage.setItem(`aiggb.usage-reminder.${id}`, date)
    }, owner.id)
  }
  const records = [
    ['geometry-a', '几何甲', 'geometry', 'A'],
    ['geometry-b', '几何乙', 'geometry', 'B'],
    ['space-a', '空间题', '3d', 'C'],
    ['probability-a', '分布题', 'probability', 'D'],
    ['calculator-a', '对数题', 'scientific', 'E'],
  ].map(([id, name, mode, label]) => ({
    id, name, mode, owner: owner.id, updated: '2026-11-06 08:15:00.000Z',
    input: '', messages: [{ role: 'user', content: `${name}的问题` }],
    report: { boardXml: xml(label), objects: [], results: [], hint: '' },
  }))
  const state = { records, providers: [], failSave: '', usage: { requests: 0, tokens: 0, days: [], models: [] } }
  await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: 'http://pb.test' } }))
  await page.route('**/api/status', route => route.fulfill({ json: { configured: true, model: 'test' } }))
  await page.route('**/api/models', route => route.fulfill({ json: [{ id: 'test', label: '数学模型', gateway: false }] }))
  await page.route('**/api/providers', route => route.fulfill({ json: state.providers }))
  await page.route('http://pb.test/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const fields = url.searchParams.get('fields')?.split(',')
    const project = record => fields ? Object.fromEntries(Object.entries(record).filter(([key]) => fields.includes(key))) : record
    if (path.endsWith('/auth-with-password') || path.endsWith('/auth-refresh') || path === '/api/auth/register') {
      return route.fulfill({ json: auth })
    }
    if (path === '/api/auth/request-code' || path === '/api/auth/reset-password') return route.fulfill({ json: { ok: true } })
    if (request.headers().authorization !== token) return route.fulfill({ status: 403, json: { message: '登录后查看会话' } })
    if (path === '/api/usage/summary') return route.fulfill({ json: { ...state.usage, sessions: records.length } })
    const base = '/api/collections/sessions/records'
    if (path === base && request.method() === 'POST') {
      if (state.failCreate) return route.fulfill({ status: 503, json: { message: '暂时无法保存' } })
      const record = { ...request.postDataJSON(), id: 'new-session' }
      records.push(record)
      return route.fulfill({ json: record })
    }
    if (path === base) return route.fulfill({ json: { page: 1, perPage: 100, totalItems: records.length, totalPages: 1, items: records.map(project) } })
    const record = records.find(item => path === `${base}/${item.id}`)
    if (!record) return route.fulfill({ status: 404, json: { message: '会话不存在' } })
    if (request.method() === 'PATCH') {
      if (state.failSave === record.id) return route.fulfill({ status: 503, json: { message: '暂时无法保存' } })
      Object.assign(record, request.postDataJSON())
    }
    if (request.method() === 'DELETE') {
      records.splice(records.indexOf(record), 1)
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: project(record) })
  })
  await page.route('**/deployggb.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.GGBApplet = class {
      constructor(options) { this.options = options }
      setHTML5Codebase() {}
      inject() {
        let notify
        window.boardMounts = (window.boardMounts || 0) + 1
        window.boardXml = '<geogebra><construction/></geogebra>'
        window.editBoard = xml => { window.boardXml = xml; notify?.() }
        this.options.appletOnLoad({
          setErrorDialogsActive() {}, evalCommandCAS() { return '2' }, setSize(width) { window.boardWidth = width }, setAxesVisible() {}, setGridVisible() {},
          showAllObjects() { window.viewFitted = true },
          reset() { window.boardXml = '<geogebra><construction/></geogebra>' },
          getAllObjectNames() { return Array.from(window.boardXml.matchAll(/label="([^"]+)"/g), match => match[1]) },
          getVisible(name) { return !window.boardXml.includes('label="' + name + '" hidden="true"') },
          addMultiuserSelection(id, title, color, label) { window.highlighted = label },
          removeMultiuserSelections() { window.highlighted = '' },
          getXML() { return window.boardXml },
          setXML(xml) { window.boardXml = xml }, registerUpdateListener(listener) { notify = listener },
          unregisterUpdateListener() { notify = undefined },
        })
      }
    }`,
  }))
  return state
}

async function signIn(page) {
  await page.getByLabel('邮箱', { exact: true }).fill('test@example.test')
  await page.getByLabel('密码', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: '登录', exact: true }).click()
}

test('idle authentication expires on an open workspace and signing in restores the session', async ({ page }) => {
  await mockServices(page)
  await page.clock.install()
  await page.goto('/workspace?session=geometry-a')
  await signIn(page)
  await expect(page.getByText('几何甲的问题')).toBeVisible()

  await page.clock.fastForward(20 * 60_000)
  await page.keyboard.press('Shift')
  await page.reload()
  await page.clock.fastForward(20 * 60_000)
  await expect(page.getByText('几何甲的问题')).toBeVisible()
  await page.clock.fastForward(11 * 60_000)
  await expect(page.getByText('登录会话已到期，请重新登录以继续使用工作台。')).toBeVisible()
  await expect(page.getByText('几何甲的问题')).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith('pocketbase_auth.session.')))).toBe(false)

  await signIn(page)
  await expect(page).toHaveURL(/\/workspace\?session=geometry-a$/)
  await expect(page.getByText('几何甲的问题')).toBeVisible()
})

test('legacy credentials require sign-in and activity cannot extend authentication past eight hours', async ({ page }) => {
  await mockServices(page)
  await page.clock.install()
  await page.addInitScript(legacyAuth => {
    if (sessionStorage.getItem('legacy-fixture')) return
    sessionStorage.setItem('legacy-fixture', '1')
    localStorage.setItem('pocketbase_auth', JSON.stringify(legacyAuth))
  }, auth)
  await page.goto('/dashboard')
  await expect(page.getByText('登录会话已到期，请重新登录以继续使用工作台。')).toBeVisible()
  await signIn(page)
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()

  for (let i = 0; i < 19; i++) {
    await page.clock.fastForward(25 * 60_000)
    await page.keyboard.press('Shift')
  }
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()
  await page.clock.fastForward(6 * 60_000)
  await expect(page.getByText('登录会话已到期，请重新登录以继续使用工作台。')).toBeVisible()
})

test('returning after inactivity clears authentication across open tabs', async ({ page, context }) => {
  await mockServices(page)
  await page.clock.install()
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()

  const peer = await context.newPage()
  await mockServices(peer)
  await peer.goto('/settings/security')
  await expect(peer.getByRole('heading', { name: '账户安全' })).toBeVisible()

  await page.clock.setSystemTime(new Date(Date.now() + 31 * 60_000))
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
  await expect(peer.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
  await expect(peer.getByRole('heading', { name: '账户安全' })).toHaveCount(0)
})

test('an activity write cannot replace a sign-in completed in another tab', async ({ page }) => {
  await mockServices(page)
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('button', { name: owner.name })).toBeVisible()

  await page.evaluate(next => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('pocketbase_auth.activity.')) {
        Storage.prototype.setItem = original
        original.call(this, 'pocketbase_auth.session.next', JSON.stringify({ ...next, signedInAt: Date.now() }))
        original.call(this, 'pocketbase_auth.active', JSON.stringify('next'))
      }
      original.call(this, key, value)
    }
  }, { token, record: { ...owner, id: 'new-owner', name: '另一位用户' } })
  await page.keyboard.press('Shift')
  await expect(page.getByRole('button', { name: '另一位用户' })).toBeVisible()
  await expect(page.getByRole('button', { name: owner.name })).toHaveCount(0)
})

test('changing email asks the user to sign in with the new address', async ({ page }) => {
  await mockServices(page)
  await page.route('http://pb.test/api/auth/change-email', route => route.fulfill({ json: { ok: true, email: 'new@example.test' } }))
  await page.goto('/settings/security')
  await signIn(page)
  await page.getByRole('button', { name: '更换邮箱' }).click()
  await page.getByLabel('新邮箱', { exact: true }).fill('new@example.test')
  await page.getByLabel('新邮箱验证码').fill('1234')
  await page.getByRole('button', { name: '更新邮箱' }).click()
  await expect(page.getByText('邮箱已更新，请用新邮箱重新登录。')).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith('pocketbase_auth.session.')))).toBe(false)
})

test('dashboard reminds users about trial limits until they dismiss it for today', async ({ page }) => {
  await mockServices(page, { showUsageReminder: true })
  await page.goto('/login')
  await signIn(page)
  const reminder = page.getByRole('dialog', { name: '试用额度提醒' })
  await expect(reminder).toBeVisible()
  const alignment = await reminder.getByLabel('今日不再提醒').evaluate(input => {
    const box = input.getBoundingClientRect()
    const text = document.createRange()
    text.selectNodeContents(input.nextSibling)
    const label = text.getBoundingClientRect()
    return { gap: label.left - box.right, offset: Math.abs(label.top + label.height / 2 - box.top - box.height / 2) }
  })
  expect(alignment.gap).toBeGreaterThanOrEqual(6)
  expect(alignment.offset).toBeLessThanOrEqual(2)
  await expect(reminder.getByRole('link', { name: '前往模型偏好' })).toHaveAttribute('href', '/settings/models')
  await reminder.getByRole('button', { name: '关闭' }).click()
  await page.reload()
  await expect(reminder).toBeVisible()
  await reminder.getByLabel('今日不再提醒').check()
  await reminder.getByRole('button', { name: '关闭' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()
  await expect(reminder).toBeHidden()
  await page.evaluate(id => localStorage.setItem(`aiggb.usage-reminder.${id}`, '2000-01-01'), owner.id)
  await page.reload()
  await expect(reminder).toBeVisible()
})

test('dashboard skips the trial reminder for accounts with a provider and shows it after the last one is removed', async ({ page }) => {
  const state = await mockServices(page, { showUsageReminder: true })
  state.providers = [{
    id: 'testprovider001', name: '个人供应商', baseUrl: 'https://provider.example/v1', protocol: 'openai',
    models: [{ id: 'personal-model', label: '个人模型' }],
  }]
  await page.goto('/login')
  await signIn(page)
  const reminder = page.getByRole('dialog', { name: '试用额度提醒' })
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()
  await expect(reminder).toBeHidden()

  const providersLoaded = page.waitForResponse(response => response.url().endsWith('/api/providers') && response.ok())
  await page.reload()
  await providersLoaded
  await expect(reminder).toBeHidden()

  state.providers = []
  await page.reload()
  await expect(reminder).toBeVisible()
})

test('graphing and CAS reopen their own workspaces from dashboard history', async ({ page }) => {
  const state = await mockServices(page)
  for (const mode of ['graphing', 'cas']) {
    state.records.push({ ...state.records[0], id: mode, name: `${mode} 历史记录`, mode, report: { ...state.records[0].report, boardXml: xml(mode) } })
  }
  await page.goto('/login')
  await signIn(page)
  for (const [mode, label] of [['graphing', '绘图'], ['cas', 'CAS']]) {
    await page.getByRole('navigation', { name: '会话模块' }).getByRole('button', { name: label, exact: true }).click()
    await page.getByRole('link', { name: `打开 ${mode} 历史记录`, exact: true }).click()
    await expect(page.getByRole('heading', { name: `当前会话 ${mode} 历史记录` })).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.__aiggb?.appName())).toBe(mode)
    await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml(mode))
    await page.goto('/dashboard')
  }
})

test('homepage and trial are public; a legacy history link requires login and opens the same session', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: /把数学题\s*画出来/ })).toBeVisible()
  await expect(page.locator('.board-host')).toHaveCount(0)
  const prompt = await page.locator('#landing-question').inputValue()
  await main.getByRole('button', { name: '带到画板' }).click()
  await expect(page).toHaveURL(/\/try\?mode=3d$/)
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  await expect(page.getByLabel('描述你的问题')).toHaveValue(prompt)
  await expect(page.getByText(/访客模式 ·|会话保存在本机/)).toHaveCount(0)
  await page.getByLabel('描述你的问题').fill('游客草稿')
  await page.goto('/?session=geometry-b')
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await expect(page.locator('.board-host')).toHaveCount(0)
  await signIn(page)
  await expect(page).toHaveURL(/\/workspace\?session=geometry-b$/)
  await expect(page.locator('.transcript')).toContainText('几何乙的问题')
  await expect(page.getByLabel('描述你的问题')).toHaveValue('')
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('B'))
})

test('login and registration both land on the personal workbench', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  await page.getByRole('banner').getByRole('link', { name: '登录', exact: true }).click()
  await signIn(page)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()
  await page.getByRole('button', { name: owner.name }).click()
  await page.getByRole('button', { name: '退出登录' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('link', { name: '注册', exact: true }).click()
  await page.getByLabel('昵称').fill('新的用户')
  await expect(page.getByText('验证邮箱后进入个人工作台。')).toHaveCount(0)
  await page.getByLabel('邮箱', { exact: true }).fill('test@example.test')
  await page.getByRole('button', { name: '发送验证码' }).click()
  await page.getByLabel('验证码').fill('1234')
  await page.getByLabel('密码', { exact: true }).fill('test-password')
  await page.getByLabel('确认密码', { exact: true }).fill('test-password')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: '注册', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: '我的工作台' })).toBeVisible()
})

test('password recovery preserves the original private settings destination', async ({ page }) => {
  await mockServices(page)
  await page.goto('/settings#account')
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await page.getByRole('link', { name: '忘记密码' }).click()
  await expect(page.getByRole('heading', { name: '找回密码' })).toBeVisible()
  await expect(page.getByText('通过邮箱验证码重设登录密码。')).toHaveCount(0)
  await page.getByLabel('邮箱', { exact: true }).fill('test@example.test')
  await page.getByRole('button', { name: '发送验证码' }).click()
  await page.getByLabel('验证码').fill('1234')
  await page.getByLabel('新密码', { exact: true }).fill('test-password')
  await page.getByLabel('确认新密码', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: '重置密码' }).click()
  await expect(page.getByText('密码已更新。请用新密码登录。')).toBeVisible()
  await page.getByRole('link', { name: '去登录' }).click()
  await signIn(page)
  await expect(page).toHaveURL(/\/settings\/security$/)
  await expect(page.getByRole('heading', { name: '账户安全' })).toBeVisible()
})

test('invalid config preserves the private destination and can be retried in place', async ({ page }) => {
  await mockServices(page)
  let requests = 0
  const loopbackRequests = []
  page.on('request', request => {
    if (request.url().startsWith('http://127.0.0.1:8090/')) loopbackRequests.push(request.url())
  })
  await page.route('**/api/config', route => {
    requests++
    if (requests === 1) return route.fulfill({ contentType: 'text/html', body: '<html></html>' })
    if (requests === 2) return route.fulfill({ status: 502, json: { pbUrl: '/pb' } })
    return route.fallback()
  })
  await page.goto('/workspace?session=geometry-b')
  await expect(page.getByRole('heading', { name: '账户服务暂不可用' })).toBeVisible()
  const retry = page.getByRole('button', { name: '重试' })
  await retry.click()
  await expect(retry).toBeEnabled()
  await retry.click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await signIn(page)
  await expect(page).toHaveURL(/session=geometry-b$/)
  await expect(page.locator('.transcript')).toContainText('几何乙的问题')
  expect(loopbackRequests).toEqual([])
})

test('workbench groups history and restores the selected drawing through a failed save and reload', async ({ page }) => {
  const state = await mockServices(page)
  await page.goto('/login')
  await signIn(page)
  const modules = page.getByRole('navigation', { name: '会话模块' })
  const history = page.locator('.session-list')
  for (const [mode, name] of [['3D', '空间题'], ['概率', '分布题'], ['计算器', '对数题']]) {
    await modules.getByRole('button', { name: new RegExp(`^${mode}`) }).click()
    await expect(history.getByRole('listitem')).toHaveCount(1)
    await expect(history).toContainText(name)
  }
  await modules.getByRole('button', { name: /^几何/ }).click()
  await expect(history.getByRole('listitem')).toHaveCount(2)
  const open = (name) => history.getByRole('listitem').filter({ hasText: name }).getByRole('link', { name: '打开' }).click()
  const goToWorkbench = () => page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '工作台', exact: true }).click()
  await open('几何甲')
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('A'))
  state.failSave = 'geometry-a'
  await page.evaluate((edited) => window.editBoard(edited), xml('A-edited'))
  await goToWorkbench()
  await open('几何乙')
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('B'))
  await expect(page.locator('.transcript')).toContainText('几何乙的问题')
  await expect(page.getByRole('button', { name: '重试同步' })).toHaveCount(0)
  await goToWorkbench()
  await open('几何甲')
  await page.reload()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('A-edited'))
  state.failSave = ''
  await page.getByRole('button', { name: '重试同步' }).click()
  await expect.poll(() => state.records.find(item => item.id === 'geometry-a').report.boardXml).toBe(xml('A-edited'))
  await expect(page.getByRole('button', { name: '重试同步' })).toHaveCount(0)
  await expect(page.locator('.sync-note')).toHaveCount(0)
  expect(state.records.find(item => item.id === 'geometry-b').report.boardXml).toBe(xml('B'))
  await goToWorkbench()
  await modules.getByRole('button', { name: /^3D/ }).click()
  const create = page.getByRole('main').getByRole('button', { name: '新建会话', exact: true })
  await expect(page.getByLabel('会话名称')).toBeHidden()
  await create.click()
  const dialog = page.getByRole('dialog', { name: '新建会话' })
  await expect(dialog.getByLabel('数学模块')).toHaveValue('3d')
  await dialog.getByLabel('会话名称').fill('不会保存的名称')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(create).toBeFocused()
  await create.click()
  await expect(dialog.getByLabel('会话名称')).toHaveValue('')
  await dialog.getByLabel('会话名称').fill('新的空间会话')
  await dialog.getByRole('button', { name: '创建会话' }).click()
  await expect(page).toHaveURL(/\/workspace\?draft=.*mode=3d/)
  await expect(page.getByText('当前会话 新的空间会话')).toBeVisible()
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  expect(state.records.find(item => item.id === 'new-session')).toBeUndefined()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe('<geogebra><construction/></geogebra>')
})

test('dashboard resumes the latest update even when another session is pinned and the reminder opens', async ({ page }) => {
  const state = await mockServices(page, { showUsageReminder: true })
  state.records[1].pinned = true
  state.usage = { ...state.usage, monthlyRequests: 95, monthlyQuota: 100 }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await signIn(page)
  const resume = page.getByRole('link', { name: /继续上次/ })
  await expect(resume).toHaveAttribute('href', '/workspace?session=geometry-a')
  await expect(page.getByRole('dialog', { name: '试用额度提醒' })).toBeVisible()
  await expect(page.getByLabel('今日不再提醒')).not.toBeFocused()
  await expect(page.getByText(/本月已使用 95/)).toBeVisible()
  await resume.press('Enter')
  await expect(page.getByRole('heading', { name: '当前会话 几何甲' })).toBeVisible()
})

test('resume follows the last board opened here and falls back after that record disappears', async ({ page }) => {
  const state = await mockServices(page)
  await page.goto('/workspace?session=space-a')
  await signIn(page)
  await expect(page.getByText('空间题的问题')).toBeVisible()
  await page.goto('/dashboard')
  const resume = page.getByRole('link', { name: /继续上次/ })
  await expect(resume).toHaveAttribute('href', '/workspace?session=space-a')
  await page.getByRole('button', { name: '收藏置顶 几何甲' }).click()
  await expect(page.getByRole('button', { name: '收藏置顶 几何甲' })).toHaveAttribute('aria-pressed', 'true')
  await expect(resume).toHaveAttribute('href', '/workspace?session=space-a')
  state.records.splice(2, 1)
  await page.reload()
  await expect(resume).toHaveAttribute('href', '/workspace?session=geometry-a')
})

test('the first drawing is an editable example and makes no cloud session until submission', async ({ page }) => {
  const state = await mockServices(page)
  state.records.length = 0
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByText('还没有保存的会话')).toBeVisible()
  await expect(page.getByText(/在画板发送第一条消息后/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: /继续上次/ })).toHaveCount(0)
  await page.getByRole('button', { name: /试试这道题/ }).click()
  await expect(page.getByLabel('描述你的问题')).toHaveValue(/外接圆/)
  await expect(page.getByRole('main').locator('.message-list article')).toHaveCount(0)
  expect(state.records).toHaveLength(0)
})

test('sharing from a fresh dashboard and from a workspace has the same controls and focus return', async ({ page }) => {
  const state = await mockServices(page)
  Object.assign(state.records[0], { shareEnabled: true, shareToken: 'sample-token' })
  await page.goto('/login')
  await signIn(page)
  await page.getByRole('button', { name: '更多操作 几何甲' }).click()
  const dialog = page.getByRole('dialog', { name: '公开只读分享' })
  const qr = dialog.getByAltText('扫码查看只读会话')
  const trigger = page.getByRole('button', { name: '分享', exact: true })
  async function checkShare() {
    await trigger.click()
    await expect(qr).toBeVisible()
    await expect(dialog.getByRole('button', { name: '关闭' })).toBeFocused()
    await expect(dialog.getByRole('switch')).toBeChecked()
    const dimensions = await Promise.all([qr, dialog.getByRole('switch')].map(el => el.evaluate(node => [node.offsetWidth, node.offsetHeight])))
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    return dimensions
  }
  const before = await checkShare()
  await page.getByRole('link', { name: /继续上次/ }).click()
  await expect(page.getByRole('heading', { name: '当前会话 几何甲' })).toBeVisible()
  expect(await checkShare()).toEqual(before)
})

test('the workspace keeps its title and example legible at 861px and the mobile tour reveals its board', async ({ page }) => {
  await mockServices(page)
  await page.setViewportSize({ width: 861, height: 720 })
  await page.goto('/workspace?draft=compact&mode=geometry')
  await page.evaluate(() => localStorage.removeItem('aiggb.onboarded'))
  await signIn(page)
  const title = page.locator('.session-name')
  await expect(title).toBeVisible()
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const first = await page.locator('.examples button').first().boundingBox()
  expect(first.y + first.height).toBeLessThanOrEqual((await page.locator('.composer').boundingBox()).y)
  await page.setViewportSize({ width: 390, height: 844 })
  const input = page.getByLabel('描述你的问题')
  await input.fill('保留这道题')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('button', { name: '画板', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.stage')).toBeVisible()
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('button', { name: '完成' }).click()
  await expect(input).toBeVisible()
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('保留这道题')
  expect(await page.evaluate(() => window.boardMounts)).toBe(1)
})

test('dashboard shows usage and a compact paginated history with session actions', async ({ page }) => {
  const state = await mockServices(page)
  const listPath = '/api/collections/sessions/records'
  const sessionRequests = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith(listPath) && request.method() === 'GET') sessionRequests.push(url)
  })
  state.usage = {
    requests: 15, monthlyRequests: 12, monthlyQuota: 100, quotaResetAt: '2027-01-01T00:00:00+08:00',
    tokens: 2536,
    days: [0, 3, 1, 0, 2, 0, 4].map((requests, index) => ({ date: `2026-11-0${index + 1}`, requests })),
    models: [{ model: 'test', requests: 15, tokens: 2536 }],
  }
  for (let index = 1; index <= 4; index++) {
    state.records.push({ ...state.records[0], id: `extra-${index}`, name: `历史几何题 ${index}` })
  }
  await page.goto('/login')
  await signIn(page)

  const main = page.getByRole('main')
  await main.getByText('用量概况', { exact: true }).click()
  const metrics = main.getByRole('region', { name: '用量概况' }).getByRole('article')
  await expect(metrics).toHaveCount(4)
  for (const [label, value] of [['累计请求数', '15'], ['云端会话', '9'], ['本月 AI 用量', '12'], ['近 7 天活跃天数', '4']]) {
    await expect(metrics.filter({ hasText: label }).locator('strong')).toHaveText(value)
  }
  const chart = main.getByRole('region', { name: '近 7 天请求' })
  await expect(chart.getByText('10 次请求', { exact: true })).toBeVisible()
  await expect(chart.getByText('累计', { exact: true })).toBeVisible()
  await expect(chart.getByRole('listitem', { name: '2026-11-07，4 次请求' })).toBeVisible()
  await chart.getByText('按模型查看请求数', { exact: true }).click()
  await expect(chart.getByText('test', { exact: true })).toBeVisible()

  const history = main.getByRole('region', { name: '历史会话' })
  const rows = history.locator('.session-list').getByRole('listitem')
  await expect(rows).toHaveCount(5)
  expect(sessionRequests).toHaveLength(1)
  expect(sessionRequests.map(url => url.searchParams.get('fields'))).toContain('id,name,mode,created,updated,thumbnail,pinned,tags')
  expect(sessionRequests.every(url => url.pathname === listPath && url.searchParams.has('fields'))).toBe(true)
  await expect(rows.first().locator('time')).toHaveAttribute('datetime', '2026-11-06T08:15:00.000Z')
  await history.getByRole('button', { name: '几何', exact: true }).click()
  await history.getByRole('button', { name: '下一页' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('历史几何题 4')
  await history.getByRole('searchbox', { name: '搜索会话' }).fill('几何乙')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('几何乙')
  await expect(history.getByRole('button', { name: '导出', exact: true })).toBeHidden()
  await rows.first().getByRole('button', { name: /更多操作/ }).click()
  const detailPath = `${listPath}/geometry-b`
  await page.route(`http://pb.test${detailPath}`, route => route.fulfill({ status: 503, json: { message: '会话暂不可用' } }), { times: 1 })
  await history.getByRole('button', { name: '导出', exact: true }).click()
  await expect(history.getByRole('alert')).toHaveText('会话暂不可用')
  const download = page.waitForEvent('download')
  await history.getByRole('button', { name: '导出', exact: true }).click()
  const exported = await download
  expect(exported.suggestedFilename()).toBe('session-几何乙.json')
  expect(sessionRequests.filter(url => url.pathname !== listPath).map(url => url.pathname)).toEqual([detailPath, detailPath])
  expect(JSON.parse(await readFile(await exported.path(), 'utf8'))).toEqual({
    id: 'geometry-b', name: '几何乙', mode: 'geometry', input: '', updated: '2026-11-06 08:15:00.000Z',
    messages: [{ role: 'user', content: '几何乙的问题' }],
    report: { boardXml: xml('B'), objects: [], results: [], hint: '' },
  })
  await history.getByRole('button', { name: '重命名', exact: true }).click()
  await history.getByLabel('新会话名称').fill('新的几何标题')
  await history.getByRole('button', { name: '保存', exact: true }).click()
  await expect(history.getByText('没有找到相关会话')).toBeVisible()
  await history.getByRole('searchbox', { name: '搜索会话' }).fill('新的几何标题')
  await expect(rows.first()).toContainText('新的几何标题')
  await rows.first().getByRole('button', { name: /更多操作/ }).click()
  await history.getByRole('button', { name: '删除', exact: true }).click()
  const deletion = page.getByRole('dialog', { name: '删除云端会话？' })
  await expect(deletion).toContainText('新的几何标题')
  await expect(deletion.getByRole('button', { name: '取消' })).toBeFocused()
  await deletion.getByRole('button', { name: '确认删除' }).click()
  await expect(rows).toHaveCount(0)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(rows).toHaveCount(1)
  await rows.first().getByRole('button', { name: /更多操作/ }).click()
  await history.getByRole('button', { name: '删除', exact: true }).click()
  await deletion.getByRole('button', { name: '确认删除' }).click()
  await expect(rows).toHaveCount(0)
  await expect(metrics.filter({ hasText: '云端会话' }).locator('strong')).toHaveText('8')

  await page.route('http://pb.test/api/usage/summary', route => route.fulfill({ status: 503, json: { message: '用量暂不可用' } }), { times: 1 })
  await page.reload()
  await main.getByText('用量概况', { exact: true }).click()
  await expect(chart.getByRole('alert')).toHaveText('用量暂不可用')
  await expect(metrics.filter({ hasText: '累计请求数' }).locator('strong')).toHaveText('—')
  await expect(metrics.filter({ hasText: '云端会话' }).locator('strong')).toHaveText('8')
  await expect(rows.first()).toContainText('几何甲')
  await history.getByRole('searchbox', { name: '搜索会话' }).fill('空间题')
  await expect(history.getByText('几何 · “空间题”')).toBeVisible()
  await chart.getByRole('button', { name: '重试用量' }).click()
  await expect(metrics.filter({ hasText: '累计请求数' }).locator('strong')).toHaveText('15')
  await expect(history.getByRole('searchbox', { name: '搜索会话' })).toHaveValue('空间题')
})

async function openGeometrySession(page) {
  await page.goto('/workspace?session=geometry-a')
  await signIn(page)
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('A'))
}

test('module shortcuts open fresh drafts and Back restores the old board and input', async ({ page }) => {
  const state = await mockServices(page)
  await openGeometrySession(page)
  const prompt = page.getByLabel('描述你的问题')
  const modules = page.getByRole('navigation', { name: '会话模块' })
  const create = modules.getByRole('button', { name: /＋ 新建/ })
  await prompt.fill('继续这道题')
  await create.click()
  await modules.getByRole('button', { name: '3D' }).click()
  await expect(page).toHaveURL(/\/workspace\?draft=.*mode=3d/)
  await expect(prompt).toHaveValue('')
  await expect(page.locator('.transcript article')).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 640 })
  await prompt.fill('空间几何')
  await create.press('Enter')
  await modules.getByRole('button', { name: '绘图' }).click()
  await expect(page).toHaveURL(/\/workspace\?draft=.*mode=graphing/)
  await page.goBack()
  await expect(prompt).toHaveValue('空间几何')
  await page.goBack()
  await expect(prompt).toHaveValue('继续这道题')
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('A'))
  expect(state.records).toHaveLength(5)
})

test('account menu dismisses with Escape and outside clicks', async ({ page }) => {
  await mockServices(page)
  await openGeometrySession(page)
  const user = page.getByRole('button', { name: owner.name })
  await user.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('.user-menu a').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(user).toHaveAttribute('aria-expanded', 'false')
  await expect(user).toBeFocused()
  await user.click()
  await page.locator('.conversation-heading').click()
  await expect(user).toHaveAttribute('aria-expanded', 'false')
})

test('conversation displays saved user and assistant messages after reload and session switching', async ({ page }) => {
  const state = await mockServices(page)
  state.records[0].messages.push({ role: 'assistant', content: '已完成平行四边形，**对边平行**。' })
  await openGeometrySession(page)
  const transcript = page.locator('.transcript')
  const checkMessages = async () => {
    await expect(transcript.locator('article.user')).toHaveText('几何甲的问题')
    await expect(transcript.locator('article.assistant')).toContainText('已完成平行四边形')
    for (const role of ['user', 'assistant']) {
      await expect(transcript.locator(`article.${role}`)).toBeVisible()
      await expect(transcript.locator(`article.${role}`)).toHaveCSS('opacity', '1')
    }
  }
  await checkMessages()
  await page.reload()
  await checkMessages()
  const sessions = page.getByRole('region', { name: '侧栏会话' })
  await sessions.getByRole('link', { name: '几何乙' }).click()
  await expect(transcript.locator('article.user')).toHaveText('几何乙的问题')
  await expect(transcript.locator('article.assistant')).toHaveCount(0)
  await sessions.getByRole('link', { name: '几何甲' }).click()
  await checkMessages()
})

test('conversation remains readable when animation frames are paused', async ({ page }) => {
  await page.addInitScript(() => {
    // Background/embedded browsers may suspend animation frames while data keeps loading.
    window.requestAnimationFrame = () => 0
    window.cancelAnimationFrame = () => {}
  })
  const state = await mockServices(page)
  state.records[0].messages.push({ role: 'assistant', content: '平行四边形已完成。' })
  await openGeometrySession(page)
  for (const role of ['user', 'assistant']) {
    const message = page.locator(`.transcript article.${role}`)
    await expect(message).toBeVisible()
    await expect(message).toHaveCSS('opacity', '1')
  }
})

test('long replies follow the bottom without pulling a reader away from earlier messages', async ({ page }) => {
  const state = await mockServices(page)
  const math = '$$\n' + 'x+'.repeat(60) + '1\n$$'
  state.records[0].messages.push({ role: 'assistant', content: math + '\n\n' + '第一段内容。\n\n'.repeat(45) })
  await replyWithText(page)
  await openGeometrySession(page)
  const chat = page.locator('.transcript')
  const gap = () => chat.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)
  const send = async text => {
    const prompt = page.getByLabel('描述你的问题')
    await prompt.fill(text)
    await prompt.press('Enter')
    await expect(prompt).toBeEnabled()
    await expect(chat.locator('.assistant').last()).toContainText('请确认需要标注哪些顶点。')
  }
  await expect.poll(gap).toBeLessThan(2)
  const formula = chat.locator('.katex-display')
  await expect(formula).toHaveCSS('overflow-y', 'hidden')
  expect(await formula.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  await chat.evaluate(el => { el.scrollTop = 80 })
  await send('继续')
  await expect.poll(() => chat.evaluate(el => el.scrollTop)).toBe(80)
  await chat.evaluate(el => { el.scrollTop = el.scrollHeight - el.clientHeight - 24 })
  await send('再补充一点')
  await expect.poll(gap).toBeLessThan(2)
})

for (const [mode, command, formats] of [
  ['scientific', 'r=2.5*10^3*3.2*10^(-1)', ['PDF', 'JSON']],
  ['probability', 'p=Normal(0,1,1.96,true)', ['PNG', 'PDF', 'JSON']],
  ['cas', 'r=1/3+1/7', ['PDF', 'JSON']],
  ['geometry', 'A=(0,0)', ['PNG', 'SVG', 'PDF', 'JSON']],
  ['graphing', 'f(x)=x^2', ['PNG', 'SVG', 'PDF', 'JSON']],
  ['3d', 'A=(0,0,1)', ['PNG', 'PDF', 'JSON']],
]) {
  test(`${mode} offers only relevant result actions, steps and exports`, async ({ page }) => {
    const state = await mockServices(page)
    const drawing = ['geometry', 'graphing', '3d'].includes(mode)
    const label = command[0]
    const record = state.records[0]
    record.mode = mode
    record.messages.push({ role: 'assistant', content: mode === 'scientific' ? '结果为 800' : '已完成' })
    record.report.boardXml = drawing ? xml(label) : xml(label).replace('/>', ' hidden="true"/>')
    record.report.results = [{ command, status: 'ok', labels: [label], error: null }]
    record.report.objects = [{ name: label }, { name: 'internal1' }, { name: 'internal2' }]
    await page.goto('/workspace?session=geometry-a')
    await signIn(page)
    await expect(page.locator('.result-status')).toContainText(drawing ? '图形已绘制' : '计算已完成')
    await expect(page.locator('.board-state')).toHaveCount(0)
    const actions = page.locator('.result-actions')
    await expect(actions.locator('button').filter({ hasText: '定位到画板图形' })).toHaveCount(drawing ? 1 : 0)
    await expect(page.getByRole('button', { name: '图形居中适配' })).toHaveCount(drawing ? 1 : 0)
    await expect(actions.getByRole('button', { name: '复制解答' })).toBeVisible()
    await actions.getByRole('button', { name: '继续修改' }).click()
    await expect(page.locator('#math-prompt')).toBeFocused()
    if (drawing) {
      await expect(page.locator('.log-head')).toContainText('1 个可见对象')
      await actions.getByRole('button', { name: '定位到画板图形' }).click()
      await expect.poll(() => page.evaluate(() => window.highlighted)).toBe(label)
    } else {
      await expect(page.locator('.followup-chip')).not.toContainText('图形')
      await expect(page.locator('.log-head')).toContainText('计算步骤')
      await expect(page.locator('.log-head')).toContainText('1 条记录')
    }
    await page.getByRole('button', { name: '导出', exact: true }).click()
    const listed = async locator => (await locator.allTextContents()).map(text => text.match(/\(([A-Z]+)\)/)?.[1])
    expect(await listed(page.locator('.exports .menu button'))).toEqual(formats)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+k')
    const palette = page.getByRole('dialog', { name: '快捷命令面板' })
    await expect(palette).toBeVisible()
    expect(await listed(palette.getByRole('option', { name: /^导出/ }))).toEqual(formats)
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 390, height: 780 })
    await page.getByRole('button', { name: '对话', exact: true }).click()
    await expect(actions.getByRole('button', { name: '查看画板' })).toHaveCount(drawing ? 1 : 0)
    if (mode === 'probability') {
      await actions.getByRole('button', { name: '查看分布图' }).click()
      await expect(page.locator('.workspace')).toHaveAttribute('data-mobile', 'board')
      await expect(page.locator('.log-head')).toContainText('1 条记录')
    }
    if (drawing) {
      await actions.getByRole('button', { name: '查看画板' }).click()
      await expect(page.locator('.workspace')).toHaveAttribute('data-mobile', 'board')
    }
  })
}

test('only the most recent probability interval offers the live distribution on mobile', async ({ page }) => {
  const state = await mockServices(page)
  const record = state.records[0]
  record.mode = 'probability'
  record.messages = ['左尾', '右尾', '只解释'].flatMap(content => [{ role: 'user', content }, { role: 'assistant', content: '好的' }])
  record.report.timeline = ['p=Normal(0,1,1,true)', 'q=1-Normal(0,1,1,true)'].map((command, i) => ({
    turn: i + 1, batches: [[{ command, status: 'ok', labels: [], error: null }]],
  })).reverse()
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/workspace?session=geometry-a')
  await signIn(page)
  const replies = page.locator('.message-list .assistant')
  await expect(page.getByRole('button', { name: '查看分布图' })).toHaveCount(1)
  await expect(replies.nth(1)).toContainText('查看分布图')
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 760 })
    const row = await replies.nth(1).locator('.result-actions button').evaluateAll(buttons => buttons.map(button => button.offsetTop))
    expect(new Set(row).size).toBe(1)
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByRole('button', { name: '查看分布图' })).toHaveCount(0)
})

test('interrupted replies keep incomplete math collapsed and re-editing does not replace a draft', async ({ page }) => {
  const state = await mockServices(page)
  const record = state.records[0]
  record.messages[0].attachmentCount = 1
  record.messages.push({ role: 'assistant', content: '$$f(x)=', interruption: 'stopped' })
  record.input = '另一道题'
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/workspace?session=geometry-a')
  await signIn(page)
  const edit = page.getByRole('button', { name: '重新编辑原题' })
  const input = page.locator('#math-prompt')
  await expect(edit).toBeDisabled()
  await expect(page.getByText('已停止生成')).toBeVisible()
  await expect(page.getByText(/原件未存入历史/)).toBeVisible()
  await expect(page.getByText('$$f(x)=')).toBeHidden()
  await page.getByText('查看未完成的解答').click()
  await expect(page.getByText('$$f(x)=')).toBeVisible()
  await input.clear()
  await edit.click()
  await expect(input).toHaveValue('几何甲的问题')
  await expect(input).toBeFocused()
  await expect(page.getByText('请重新添加附件')).toBeVisible()
  await expect(page.locator('.message-list article')).toHaveCount(2)
})

test('a corrected CAS number does not point at a graph from an earlier attempt', async ({ page }) => {
  const state = await mockServices(page)
  const record = state.records[0]
  record.mode = 'cas'
  record.messages = ['求导', '定积分'].flatMap(content => [{ role: 'user', content }, { role: 'assistant', content: '完成' }])
  const graph = { command: 'f=Derivative(x^2,x)', status: 'ok', labels: ['f'], error: null }
  const result = { command: 'r=Simplify(1/30)', value: '1 / 30', status: 'ok', labels: ['r'], error: null }
  record.report.boardXml = xml('f')
  record.report.timeline = [
    { turn: 2, batches: [[graph, { command: 'bad()', status: 'failed', labels: [], error: '命令失败' }], [result]] },
    { turn: 1, batches: [[graph]] },
  ]
  await page.goto('/workspace?session=geometry-a')
  await signIn(page)
  const replies = page.locator('article.assistant')
  await expect(replies.first()).toContainText('定位到画板图形')
  await expect(replies.last()).toContainText('计算已完成')
  await expect(replies.last()).not.toContainText('定位到画板图形')
  await expect(page.locator('.log-count')).toHaveText('4 条记录')
})

test('locate follows visible objects from this reply only, including redefinitions and manual removal', async ({ page }) => {
  const state = await mockServices(page)
  const record = state.records[0]
  const commands = [
    ['A=(0,0)', ['A']], ['B=(1,1)', ['B']], ['A=(1,4)', []], ['StartAnimation(false)', []],
  ]
  record.messages = commands.flatMap(([command]) => [{ role: 'user', content: command }, { role: 'assistant', content: '好的' }])
  record.report.timeline = commands.map(([command, labels], i) => ({
    turn: i + 1, batches: [[{ command, status: 'ok', labels, error: null }]],
  }))
  await openGeometrySession(page)
  const locate = page.getByRole('button', { name: '定位到画板图形' })
  await expect(locate).toHaveCount(2)
  await locate.last().click()
  await expect.poll(() => page.evaluate(() => window.highlighted)).toBe('A')
  await page.evaluate(next => window.editBoard(next), xml('A').replace('/>', ' hidden="true"/>'))
  await expect(locate).toHaveCount(0)
  await expect(page.locator('.result-status').filter({ hasText: '图形已绘制' })).toHaveCount(0)
  await page.evaluate(next => window.editBoard(next), xml('B'))
  await expect(locate).toHaveCount(1)
  await expect(page.locator('article.assistant').nth(1)).toContainText('定位到画板图形')
  await page.evaluate(next => window.editBoard(next), xml('C'))
  await expect(locate).toHaveCount(0)
})

test('guest palette switches the actual calculator, keeps drafts separate and drops stale prompts', async ({ page }) => {
  await mockServices(page)
  await page.addInitScript(boardXml => {
    const results = [{ command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null }]
    localStorage.setItem('aiggb.sessions', JSON.stringify({ geometry: {
      messages: [{ role: 'user', content: '画 A' }, { role: 'assistant', content: '已画好' }],
      report: { boardXml, results, objects: [], hint: '' },
    } }))
  }, xml('A'))
  await page.goto('/try?mode=geometry')
  await page.getByRole('button', { name: '继续修改' }).click()
  await page.locator('#math-prompt').fill('未发送的几何问题')
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox').fill('scientific')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/mode=scientific/)
  await expect(page.locator('.workbench')).toHaveAttribute('data-mode', 'scientific')
  await expect(page.locator('.followup-chip')).toHaveCount(0)
  await expect(page.locator('#math-prompt')).toHaveValue('')
  await page.locator('.modes').getByText('几何').click()
  await expect(page.locator('#math-prompt')).toHaveValue('未发送的几何问题')
  await expect(page.locator('.followup-chip')).toHaveCount(0)
})

test('guest menus omit unavailable sharing and speech input', async ({ page }) => {
  await mockServices(page)
  await page.addInitScript(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = undefined
  })
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/try?mode=scientific')
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await expect(page.locator('.new-module .menu')).toContainText('导出会话数据')
  await expect(page.locator('.new-module .menu')).not.toContainText(/分享|PNG|SVG/)
  await page.keyboard.press('Escape')
  await expect(page.locator('.compact-tools > button')).toHaveAccessibleName('添加文件')
})

test('legacy commands stay on the original reply after a text-only follow-up and reload', async ({ page }) => {
  const state = await mockServices(page)
  await replyWithText(page)
  state.records[0].messages.push({ role: 'assistant', content: '已画 A' })
  state.records[0].report.results = [{ command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null }]
  await openGeometrySession(page)
  const replies = page.locator('article.assistant')
  await expect(replies.first()).toContainText('定位到画板图形')
  await page.locator('#math-prompt').fill('这是什么意思？')
  await page.locator('#math-prompt').press('Enter')
  await expect(replies.last()).toContainText('请确认需要标注哪些顶点', { timeout: 30000 })
  await expect.poll(() => state.records[0].messages.length).toBe(4)
  await page.reload()
  await expect(replies).toHaveCount(2)
  await expect(replies.last()).not.toContainText('定位到画板图形')
  await expect(replies.first()).toContainText('定位到画板图形')
})

test('PNG downloads use a blob and preserve the original bytes in embedded browsers', async ({ page }) => {
  await mockServices(page)
  await openGeometrySession(page)
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+Xw8J6AAAAABJRU5ErkJggg=='
  await page.evaluate(data => { window.__aiggb.getApi().getPNGBase64 = () => data }, png)
  await page.getByRole('button', { name: '导出', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /导出图片/ }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('几何甲.png')
  expect((await readFile(await file.path())).toString('base64')).toBe(png)
  expect(file.url()).toMatch(/^blob:/)
})

test('scientific handouts print the answer without invoking the unsupported image API', async ({ page }) => {
  const state = await mockServices(page)
  state.records[4].messages.push({ role: 'assistant', content: '结果为 800' })
  await page.goto('/workspace?session=calculator-a')
  await signIn(page)
  await expect(page.locator('.board-state')).toHaveCount(0)
  await expect(page.locator('article.assistant')).toContainText('800')
  await page.evaluate(() => {
    window.__aiggb.getApi().getPNGBase64 = () => { throw new Error('No graphics view') }
    window.print = () => { window.printed = document.querySelector('.handout').textContent }
  })
  await page.locator('.exports>.btn').click()
  await page.getByRole('button', { name: /导出讲义/ }).click()
  await expect.poll(() => page.evaluate(() => window.printed)).toContain('结果为 800')
})

test('a blocked clipboard does not report a successful copy', async ({ page }) => {
  const state = await mockServices(page)
  state.records[0].messages.push({ role: 'assistant', content: '解答' })
  state.records[0].report.results = [{ command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null }]
  await openGeometrySession(page)
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Denied') } })
  const copy = page.getByRole('button', { name: '复制解答' })
  await copy.click()
  await expect(page.getByText(/复制失败/)).toBeVisible()
  await expect(copy).not.toContainText('已复制')
  await page.locator('.log-head').click()
  await page.locator('.log li .copy').click()
  await expect(page.getByText(/复制失败/)).toHaveCount(2)
})

test('a failed last batch cannot be presented as a completed calculation', async ({ page }) => {
  const state = await mockServices(page)
  const record = state.records[4]
  record.messages.push({ role: 'assistant', content: '请检查条件' })
  const ok = { command: 'r=2', status: 'ok', labels: ['r'], error: null }
  const failed = { command: 'BAD(1)', status: 'failed', labels: [], error: '语法错误' }
  record.report.timeline = [{ turn: 1, batches: [[ok, failed]] }]
  await page.goto('/workspace?session=calculator-a')
  await signIn(page)
  await expect(page.locator('article.assistant')).toContainText('请检查条件')
  await expect(page.locator('article.assistant')).not.toContainText('计算已完成')
  record.report.timeline[0].batches.push([ok])
  await page.reload()
  await expect(page.locator('.result-status')).toContainText('计算已完成')
})

test('command previews follow pointer and keyboard focus and leave the saved XML alone', async ({ page }) => {
  const state = await mockServices(page)
  state.records[0].report.results = [
    { command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null },
    { command: 'A=(1,4)', status: 'ok', labels: [], error: null },
  ]
  await openGeometrySession(page)
  await page.locator(".log-head").click()
  const row = page.locator('.log li').first()
  const highlight = () => page.evaluate(() => window.highlighted)
  await row.hover()
  await expect.poll(highlight).toBe('A')
  await page.locator('.conversation-heading').hover()
  await expect.poll(highlight).toBe('')
  await row.getByRole('button', { name: '复制' }).focus()
  await expect.poll(highlight).toBe('A')
  await page.keyboard.press('Shift+Tab')
  await expect.poll(highlight).toBe('')
  await page.locator('.log li').last().hover()
  await expect.poll(highlight).toBe('A')
  expect(await page.evaluate(() => window.boardXml)).toBe(xml('A'))
  await page.setViewportSize({ width: 844, height: 390 })
  await page.getByRole('button', { name: '画板', exact: true }).click()
  await expect(row).toBeHidden()
  expect((await page.locator('.board-frame').boundingBox()).height).toBeGreaterThan(170)
  await page.getByRole('button', { name: /作图步骤/ }).click()
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: '专注画板' }).click()
  await expect(page.locator('.board-frame')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row).toBeVisible()
})

test('collapsing the sidebar widens the conversation and preserves the board and draft', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockServices(page)
  await openGeometrySession(page)
  const width = () => page.locator('.conversation').evaluate(el => el.clientWidth)
  const original = await width()
  const mounts = await page.evaluate(() => window.boardMounts)
  const draft = page.getByLabel('描述你的问题')
  await draft.fill('仍在编辑的草稿')
  await page.getByRole('button', { name: '折叠侧栏' }).click()
  await expect.poll(width).toBeGreaterThan(original + 60)
  await expect.poll(() => page.locator('.board-frame').evaluate(el => window.boardWidth === el.clientWidth)).toBe(true)
  await expect(draft).toHaveValue('仍在编辑的草稿')
  expect(await page.evaluate(() => window.boardMounts)).toBe(mounts)
  expect(await page.evaluate(() => window.boardXml)).toBe(xml('A'))
  await page.getByRole('button', { name: '展开侧栏' }).click()
  await expect.poll(width).toBe(original)
  await page.getByRole('button', { name: '折叠侧栏' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '展开侧栏' })).toBeVisible()
  await expect.poll(width).toBeGreaterThan(original + 60)
})

test('the desktop divider resizes both panes and leaves the work intact', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockServices(page)
  await openGeometrySession(page)
  const divider = page.getByRole('separator', { name: '调整对话与画板宽度' })
  const conversation = page.locator('.conversation')
  const frame = page.locator('.board-frame')
  const draft = page.getByLabel('描述你的问题')
  await draft.fill('拖动时保留这条草稿')
  const startWidth = await conversation.evaluate(el => el.clientWidth)
  const startBoardWidth = await frame.evaluate(el => el.clientWidth)
  const mounts = await page.evaluate(() => window.boardMounts)

  await expect(divider).toBeVisible()
  await expect(divider).toHaveAttribute('aria-valuenow', '36')
  const { x, y, width, height } = await divider.boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 120, y + height / 2, { steps: 5 })
  await expect.poll(() => conversation.evaluate(el => el.clientWidth)).toBeGreaterThan(startWidth + 100)
  await expect.poll(() => frame.evaluate((el, initial) => window.boardWidth === el.clientWidth && el.clientWidth < initial, startBoardWidth)).toBe(true)
  const draggedWidth = await conversation.evaluate(el => el.clientWidth)
  await page.mouse.up()
  await page.mouse.move(x, y)
  expect(await conversation.evaluate(el => el.clientWidth)).toBe(draggedWidth)
  await divider.press('ArrowLeft')
  await expect.poll(() => conversation.evaluate(el => el.clientWidth)).toBeLessThan(draggedWidth)
  await divider.press('Home')
  await expect(divider).toHaveAttribute('aria-valuenow', await divider.getAttribute('aria-valuemin'))
  await divider.press('End')
  await expect(divider).toHaveAttribute('aria-valuenow', await divider.getAttribute('aria-valuemax'))
  await expect.poll(() => frame.evaluate(el => window.boardWidth === el.clientWidth)).toBe(true)
  await expect(draft).toHaveValue('拖动时保留这条草稿')
  expect(await page.evaluate(() => window.boardMounts)).toBe(mounts)
  expect(await page.evaluate(() => window.boardXml)).toBe(xml('A'))

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(divider).toBeHidden()
  await expect(draft).toHaveValue('拖动时保留这条草稿')
  await page.reload()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(divider).toHaveAttribute('aria-valuenow', '65')
  await page.evaluate(() => localStorage.setItem('aiggb.conversation-share', 'invalid'))
  await page.reload()
  await expect(divider).toHaveAttribute('aria-valuenow', '36')
})

test('sidebar switches directly between drawings and creates a blank session in the chosen module', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = await mockServices(page)
  await openGeometrySession(page)
  const sessions = page.getByRole('region', { name: '侧栏会话' })
  await expect(sessions.getByRole('link', { name: '几何甲' })).toHaveAttribute('aria-current', 'page')
  state.failSave = 'geometry-a'
  await page.evaluate((edited) => window.editBoard(edited), xml('A-sidebar-edit'))
  await sessions.getByRole('link', { name: '几何乙' }).click()
  await expect(page).toHaveURL(/session=geometry-b$/)
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('B'))
  await expect(page.locator('.transcript')).toContainText('几何乙的问题')
  await expect(sessions.getByRole('link', { name: '几何乙' })).toHaveAttribute('aria-current', 'page')
  expect(await page.evaluate(() => window.boardMounts)).toBeGreaterThan(1)
  await sessions.getByRole('link', { name: '几何甲' }).click()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('A-sidebar-edit'))
  await sessions.getByRole('combobox', { name: '会话模块' }).selectOption('probability')
  await expect(sessions.getByRole('link', { name: '分布题' })).toBeVisible()
  await expect(sessions.getByRole('link', { name: '几何甲' })).toHaveCount(0)
  await sessions.getByRole('button', { name: '新建 概率 会话' }).click()
  await expect(page).toHaveURL(/draft=.*mode=probability/)
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  expect(state.records.find(item => item.id === 'new-session')).toBeUndefined()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe('<geogebra><construction/></geogebra>')
})

test('mobile navigation offers history and new sessions for the signed-in user', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const state = await mockServices(page)
  await openGeometrySession(page)
  const menu = page.getByRole('dialog', { name: '导航菜单' })
  const sessions = menu.getByRole('region', { name: '侧栏会话' })
  await page.getByRole('button', { name: '打开导航' }).click()
  await sessions.getByRole('combobox', { name: '会话模块' }).selectOption('scientific')
  await sessions.getByRole('link', { name: '对数题' }).click()
  await expect(page).toHaveURL(/session=calculator-a$/)
  await expect(menu).toBeHidden()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('E'))
  await page.getByRole('button', { name: '打开导航' }).click()
  await sessions.getByRole('button', { name: '新建 计算器 会话' }).click()
  await expect(page).toHaveURL(/draft=.*mode=scientific/)
  await expect(menu).toBeHidden()
  expect(state.records.find(item => item.id === 'new-session')).toBeUndefined()
})

test('scientific history restores its angle unit in a separate browser context', async ({ page, browser }) => {
  const state = await mockServices(page)
  await page.goto('/workspace?session=calculator-a')
  await signIn(page)
  const degrees = page.getByRole('button', { name: '角度制（°）', exact: true })
  await expect(degrees).toBeEnabled()
  await degrees.click()
  const radians = page.getByRole('button', { name: '弧度制（rad）', exact: true })
  await page.setViewportSize({ width: 390, height: 760 })
  await page.getByRole('button', { name: '画板', exact: true }).click()
  await expect(page.getByRole('button', { name: '画板', exact: true })).toHaveCSS('background-color', 'rgb(33, 79, 245)')
  await radians.hover()
  await expect(radians).toHaveCSS('background-color', 'rgb(33, 79, 245)')
  await page.getByRole('button', { name: '对话', exact: true }).click()
  await page.getByRole('button', { name: '切换为角度' }).click()
  await expect(page.locator('.conversation')).toContainText('当前单位为角度')
  await page.getByRole('button', { name: '切换为弧度' }).click()
  await expect.poll(() => state.records.find(item => item.id === 'calculator-a').angleUnit).toBe('radian')

  const other = await browser.newContext({ baseURL: new URL(page.url()).origin })
  try {
    const newPage = await other.newPage()
    await mockServices(newPage)
    await newPage.route('http://pb.test/api/collections/sessions/records/calculator-a', route =>
      route.fulfill({ json: state.records.find(item => item.id === 'calculator-a') }))
    await newPage.goto('/workspace?session=calculator-a')
    await signIn(newPage)
    await expect(newPage.locator('.conversation')).toContainText('当前单位为弧度')
    await expect(newPage.getByRole('button', { name: '弧度制（rad）', exact: true })).toBeVisible()
  } finally {
    await other.close()
  }
})

async function replyWithText(page) {
  await page.route('**/llm/chat/completions', route => route.fulfill({ contentType: 'text/event-stream', body:
    'data: ' + JSON.stringify({ id: 'reply', created: 1, model: 'test', choices: [{ index: 0, delta: { content: '请确认需要标注哪些顶点。' }, finish_reason: null }] }) + '\n\n' +
    'data: ' + JSON.stringify({ id: 'reply', created: 1, model: 'test', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n',
  }))
}

test('new drafts stay out of history until the first message, then save once with an automatic title', async ({ page }) => {
  const state = await mockServices(page)
  await replyWithText(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openGeometrySession(page)
  const sidebar = page.getByRole('region', { name: '侧栏会话' })
  for (let index = 0; index < 3; index++) {
    await sidebar.getByRole('button', { name: '新建 几何 会话' }).click()
    await expect(page.getByLabel('描述你的问题')).toBeEnabled()
    await expect(page.locator('.transcript article')).toHaveCount(0)
  }
  expect(state.records).toHaveLength(5)
  const prompt = page.getByLabel('描述你的问题')
  const examples = page.getByText('试试示例问题', { exact: true })
  await expect(page.getByRole('button', { name: '分享', exact: true })).toHaveCount(0)
  await expect(examples).toBeVisible()
  await expect(page.locator('.conversation form').getByRole('button', { name: /^当前模型/ })).toBeVisible()
  await prompt.fill('帮我画一个平行四边形')
  await page.waitForTimeout(1000) // Exercise the debounced autosave of an unsent draft.
  expect(state.records).toHaveLength(5)
  await expect(sidebar.getByRole('link', { name: '新会话', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(prompt).toHaveValue('帮我画一个平行四边形')
  await expect(prompt).toBeEnabled()
  const mounts = await page.evaluate(() => window.boardMounts)
  await prompt.press('Enter')
  await expect(examples).toBeHidden()
  await expect(page).toHaveURL(/session=new-session$/)
  await expect(page.getByRole('button', { name: '分享', exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.boardMounts)).toBe(mounts)
  expect(state.records).toHaveLength(6)
  expect(state.records[5]).toMatchObject({ name: '平行四边形', mode: 'geometry' })
  expect(state.records[5].messages).toHaveLength(2)
  await expect(sidebar.getByRole('link', { name: '平行四边形', exact: true })).toBeVisible()
  await prompt.fill('请标注四个顶点')
  await prompt.press('Enter')
  await expect.poll(() => state.records[5].messages.length).toBe(4)
  await page.reload()
  await expect(page.locator('.transcript')).toContainText('帮我画一个平行四边形')
  await expect(page.locator('.transcript')).toContainText('请标注四个顶点')
  expect(state.records).toHaveLength(6)
})

test('the advertised Meta+Enter shortcut sends once and Escape is not advertised for entering focus', async ({ page }) => {
  const state = await mockServices(page)
  await replyWithText(page)
  await openGeometrySession(page)
  await page.locator('#math-prompt').fill('请画一个三角形')
  await page.keyboard.press('Meta+Enter')
  await expect.poll(() => state.records[0].messages.length).toBe(3)
  await page.keyboard.press('Control+k')
  const focus = page.getByRole('option', { name: /进入专注画板/ })
  await expect(focus).toBeVisible()
  await expect(focus).not.toContainText('Esc')
})

test('focus and fit use the existing board, Escape exits one layer at a time', async ({ page }) => {
  await mockServices(page)
  await openGeometrySession(page)
  const mounts = await page.evaluate(() => window.boardMounts)
  await page.getByRole('button', { name: '专注画板' }).click()
  await expect(page.locator('.conversation')).toBeHidden()
  await expect.poll(() => page.evaluate(() => window.boardWidth)).toBeGreaterThan(1100)
  await page.getByRole('button', { name: '图形居中适配' }).click()
  expect(await page.evaluate(() => window.viewFitted)).toBe(true)
  await page.getByRole('button', { name: '画板选项' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '退出专注' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.conversation')).toBeVisible()
  expect(await page.evaluate(() => window.boardMounts)).toBe(mounts)
  expect(await page.evaluate(() => window.boardXml)).toBe(xml('A'))
})

test('clearing just the board preserves chat and input, resetting the session clears both', async ({ page }) => {
  const state = await mockServices(page)
  state.records[0].report.results = [{ command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null }]
  await openGeometrySession(page)
  const transcript = page.locator('.transcript')
  const options = page.getByRole('button', { name: '画板选项' })
  const prompt = page.getByLabel('描述你的问题')
  await prompt.fill('保留草稿')
  await options.click()
  await page.getByRole('button', { name: '清空画板' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(options).toBeFocused()
  await expect(transcript).toContainText('几何甲的问题')
  expect(await page.evaluate(() => window.boardXml)).toBe(xml('A'))
  await options.click()
  await page.getByRole('button', { name: '清空画板' }).click()
  await dialog.getByRole('button', { name: '确认清空' }).click()
  await expect.poll(() => state.records[0].report.boardXml).toBe('<geogebra><construction/></geogebra>')
  await page.reload()
  await expect(transcript).toContainText('几何甲的问题')
  await expect(prompt).toHaveValue('保留草稿')
  if (await page.locator('.log-head').getAttribute('aria-expanded') === 'false') await page.locator('.log-head').click()
  await expect(page.locator('.log')).toContainText('已清空画板')
  await page.evaluate(next => window.editBoard(next), xml('A'))
  await page.locator('.log code').hover()
  expect(await page.evaluate(() => window.highlighted)).toBeFalsy()
  await options.click()
  await page.getByRole('button', { name: '重置会话' }).click()
  await dialog.getByRole('button', { name: '确认重置' }).click()
  await expect(prompt).toHaveValue('')
  await expect(page.locator('.log code')).toHaveCount(0)
  await expect(transcript).not.toContainText('几何甲的问题')
  await expect.poll(() => state.records[0].messages).toEqual([])
  expect(await page.evaluate(() => window.boardXml)).toBe('<geogebra><construction/></geogebra>')
  await expect(page.getByText('试试示例问题')).toBeHidden()
  await page.reload()
  await expect(transcript).not.toContainText('几何甲的问题')
})

test('a slow CAS download can finish or retry without losing a draft', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockServices(page)
  await page.clock.install()
  await page.route('**/deployggb.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.GGBApplet = class {
      constructor(options) { this.options = options }
      inject() {
        this.options.appletOnLoad({
          setErrorDialogsActive() {}, setSize() {}, getAllObjectNames() { return [] },
          evalCommandCAS() { window.polling = true; return window.ready ? '2' : '?' }
        })
      }
    }`,
  }))
  await page.goto('/try?mode=cas')
  await page.waitForFunction(() => window.polling)
  const prompt = page.getByLabel('描述你的问题')
  await prompt.fill('精确计算 1/3+1/7')
  await page.clock.fastForward(100_000)
  const status = page.locator('#composer-board-status')
  await expect(status).toContainText('继续等待')
  await expect(page.locator('.board-state [role=alert]')).toHaveCount(0)
  await page.getByRole('button', { name: '重新加载', exact: true }).click()
  await expect(status).toContainText('先输入题目')
  await page.clock.fastForward(240_000)
  await expect(status).toContainText('继续等待')
  await page.evaluate(() => { window.ready = true })
  await page.clock.fastForward(1_000)
  await expect(status).toHaveCount(0)
  await expect(prompt).toHaveValue('精确计算 1/3+1/7')
})

test('a partially mounted calculator cannot cover the desktop retry button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockServices(page)
  await page.clock.install()
  await page.route('**/deployggb.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.GGBApplet = class {
      constructor(options) { this.options = options }
      inject(host) {
        if (window.tried) return this.options.appletOnLoad({
          setErrorDialogsActive(){}, setSize(){}, setAxesVisible(){}, setGridVisible(){}, getAllObjectNames(){return []}
        })
        window.tried = true
        host.style.cssText = 'position:absolute;inset:0;z-index:9999;background:white'
      }
    }`,
  }))
  await page.goto('/try')
  await page.waitForFunction(() => window.tried)
  const prompt = page.getByLabel('描述你的问题')
  await prompt.fill('画一个圆')
  await page.clock.fastForward(65_000)
  await expect(page.locator('.board-state')).toContainText('首次加载')
  await expect(page.locator('#composer-board-status')).toContainText('先输入题目')
  await page.clock.fastForward(30_000)
  await page.getByRole('button', { name: '重新加载', exact: true }).click({ timeout: 3000 })
  await expect(page.locator('.board-state')).toBeHidden()
  await expect(prompt).toHaveValue('画一个圆')
})

test('an interrupted GeoGebra script download retries once without clearing the question', async ({ page }) => {
  await mockServices(page)
  let requests = 0
  await page.route('**/deployggb.js', route => ++requests === 1 ? route.abort('connectionclosed') : route.fallback())
  await page.goto('/try?mode=3d')
  const prompt = page.getByLabel('描述你的问题')
  await prompt.fill('画一个碗')
  await expect(page.locator('.conversation button[type=submit]')).toBeEnabled()
  await expect(prompt).toHaveValue('画一个碗')
  expect(requests).toBe(2)
})

for (const width of [320, 390]) {
  test(`the conversation recovers a failed board and preserves the prompt at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockServices(page)
    await replyWithText(page)
    await page.route('**/deployggb.js', route => route.abort(), { times: 2 })
    await page.goto('/try')
    const conversation = page.locator('.conversation')
    const prompt = conversation.getByLabel('描述你的问题')
    const retry = conversation.getByRole('button', { name: '重新加载画板' })
    await expect(retry).toBeVisible()
    await prompt.fill('画一个三角形')
    const send = conversation.locator('button[type=submit]')
    await expect(send).toBeDisabled()
    await retry.click()
    await expect(send).toBeEnabled()
    await expect(prompt).toHaveValue('画一个三角形')
    await send.click()
    await expect(conversation.locator('.transcript')).toContainText('请确认需要标注哪些顶点。')
  })
}

test('an explicitly named draft keeps its name on the first save', async ({ page }) => {
  const state = await mockServices(page)
  await replyWithText(page)
  await page.goto('/login')
  await signIn(page)
  await page.getByRole('main').getByRole('button', { name: '新建会话', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '新建会话' })
  await dialog.getByLabel('会话名称').fill('课堂练习')
  await dialog.getByRole('button', { name: '创建会话' }).click()
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  expect(state.records).toHaveLength(5)
  await page.getByLabel('描述你的问题').fill('画一个三角形')
  await page.getByLabel('描述你的问题').press('Enter')
  await expect(page).toHaveURL(/session=new-session$/)
  expect(state.records[5].name).toBe('课堂练习')
})

test('a failed first save recovers the draft and its title after reload without duplicating history', async ({ page }) => {
  const state = await mockServices(page)
  await replyWithText(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openGeometrySession(page)
  await page.getByRole('region', { name: '侧栏会话' }).getByRole('button', { name: '新建 几何 会话' }).click()
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  state.failCreate = true
  await page.getByLabel('描述你的问题').fill('画一个三角形')
  await page.getByLabel('描述你的问题').press('Enter')
  await expect(page.getByRole('button', { name: '重试同步' })).toBeVisible()
  expect(state.records).toHaveLength(5)
  await page.reload()
  await expect(page.locator('.transcript')).toContainText('画一个三角形')
  await expect(page.getByRole('button', { name: '重试同步' })).toBeEnabled()
  state.failCreate = false
  await page.getByRole('button', { name: '重试同步' }).click()
  await expect(page).toHaveURL(/session=new-session$/)
  expect(state.records).toHaveLength(6)
  expect(state.records[5].name).toBe('三角形')
})

test('a guest module link opens the chosen board and an example fills an editable draft', async ({ page }) => {
  await mockServices(page)
  await replyWithText(page)
  await page.addInitScript(() => localStorage.setItem('aiggb.mode', JSON.stringify('geometry')))
  await page.goto('/try?mode=graphing')
  const modes = page.getByRole('navigation', { name: '计算器模式' })
  await expect(modes.getByRole('button', { name: '绘图', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const prompt = page.getByLabel('描述你的问题')
  const first = '画出 y=x² 和 y=4，并标出交点'
  await page.getByRole('button', { name: first }).click()
  await expect(prompt).toBeFocused()
  await expect(prompt).toHaveValue(first)
  await expect(page.locator('.welcome .lede')).toHaveCount(0)
  await expect(page.locator('.transcript article')).toHaveCount(0)
  await expect(page.getByText('试试示例问题', { exact: true })).toBeHidden()
  const edited = first.replace('y=4', 'y=9')
  await prompt.fill(edited)
  await modes.getByRole('button', { name: '几何', exact: true }).click()
  await expect(page).toHaveURL(/\/try\?mode=geometry$/)
  await modes.getByRole('button', { name: '绘图', exact: true }).click()
  await expect(page).toHaveURL(/\/try\?mode=graphing$/)
  await page.reload()
  await expect(prompt).toHaveValue(edited)
  await expect(page.locator('.composer-send')).toBeEnabled()
  await prompt.press('Enter')
  await expect(page.locator('.transcript .user')).toHaveText(edited)
  await expect(page.locator('.transcript .assistant')).toContainText('请确认需要标注哪些顶点。')
})

test('login shows inline feedback and restores a landing question exactly once', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  await page.locator('#landing-mode').selectOption('3d')
  await page.locator('#landing-question').fill('画一个球')
  await expect(page.getByText(/无需登录，确认后发送|题目可编辑，进入画板后确认发送/)).toHaveCount(0)
  await page.getByText('登录并探索', { exact: true }).click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await expect(page.getByRole('link', { name: /游客试用/ })).toHaveAttribute('href', '/try')
  await expect(page.getByText(/登录最长保持|闲置 30 分钟|登录后，继续上次/)).toHaveCount(0)
  const email = page.getByLabel('邮箱', { exact: true })
  await email.fill('bad')
  await email.blur()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await signIn(page)
  await expect(page.locator('#math-prompt')).toHaveValue('画一个球')
  await expect(page.getByText(/本机草稿 ·|发送消息后保存到云端/)).toHaveCount(0)
  await page.locator('#math-prompt').fill('')
  await page.reload()
  await expect(page.locator('#math-prompt')).toHaveValue('')
  await page.goto('/workspace')
  await expect(page).toHaveURL(/draft=.*mode=3d/)
  await expect(page.locator('.transcript article')).toHaveCount(0)
})

test('rename, export, open a class link and render the shared board without write access', async ({ page }) => {
  const state = await mockServices(page)
  await openGeometrySession(page)
  await page.getByRole('button', { name: '重命名会话' }).click()
  const name = page.getByLabel('会话名称', { exact: true })
  await name.fill('我的圆')
  await name.press('Enter')
  await expect(page.locator('.session-name')).toContainText('我的圆')
  await expect.poll(() => state.records[0].name).toBe('我的圆')
  await page.locator('.exports>.btn').click()
  const download = page.waitForEvent('download')
  await page.evaluate(next => window.editBoard(next), xml('Latest'))
  await page.getByRole('button', { name: /导出会话数据/ }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('我的圆.json')
  expect(JSON.parse(await readFile(await file.path(), 'utf8')).report.boardXml).toBe(xml('Latest'))
  await expect.poll(() => state.records[0].report.boardXml).toBe(xml('Latest'))
  const token = 'a'.repeat(48)
  await page.route('http://pb.test/api/sessions/geometry-a/share', route => route.fulfill({ json: { token } }))
  await page.getByRole('button', { name: '分享', exact: true }).click()
  await page.getByLabel('开启公开只读链接').check()
  await expect(page.getByAltText('扫码查看只读会话')).toBeVisible()
  await page.route('http://pb.test/api/share/' + token, route => route.fulfill({ json: state.records[0] }))
  await page.evaluate(() => localStorage.clear())
  await page.goto('/share/' + token)
  await expect(page.getByRole('heading', { name: '我的圆' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.boardXml)).toBe(xml('Latest'))
  await expect(page.locator('textarea')).toHaveCount(0)
})

test('mobile guests can attach multiple images and files, preview them in a modal, and remove them via corner close button', async ({ page }) => {
  await mockServices(page)
  await page.setViewportSize({ width: 540, height: 900 })
  await page.goto('/try')
  await page.getByRole('button', { name: '题型模板' }).click()
  await page.getByRole('button', { name: '几何 · 三角形外接圆' }).click()
  await expect(page.locator('#math-prompt')).toHaveValue(/三角形/)

  const png = await page.screenshot()
  await page.locator('input[type=file]').setInputFiles([
    { name: 'fig1.png', mimeType: 'image/png', buffer: png },
    { name: 'fig2.png', mimeType: 'image/png', buffer: png },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('已知三角形 ABC，AB=5') },
  ])

  await expect(page.locator('.composer .attachment-tile.is-image img')).toHaveCount(2)
  await expect(page.locator('.composer .attachment-tile.is-image img').first()).toHaveAttribute('src', /^data:image\/jpeg/)
  await expect(page.locator('.composer .attachment-tile.is-file')).toContainText('notes.txt')
  await expect(page.locator('.composer')).not.toContainText('随本轮发送')
  await expect(page.getByRole('button', { name: '移除', exact: true })).toHaveCount(0)

  // Open image modal, switch to next image, and close via close button.
  await page.getByRole('button', { name: '查看图片：fig1.png' }).click()
  await expect(page.locator('.attachment-modal[open] .attachment-modal-img')).toBeVisible()
  const closeBox = await page.getByRole('button', { name: '关闭预览' }).boundingBox()
  expect(closeBox).toBeTruthy()
  expect(Math.abs(closeBox.width - closeBox.height)).toBeLessThanOrEqual(1)
  await expect(page.locator('.attachment-modal')).toContainText('1 / 2')
  await page.getByRole('button', { name: '下一张' }).click()
  await expect(page.locator('.attachment-modal')).toContainText('2 / 2')
  await page.getByRole('button', { name: '关闭预览' }).click()
  await expect(page.locator('.attachment-modal[open]')).toHaveCount(0)

  // Open text file modal and verify extracted content, then close by clicking outside backdrop.
  await page.getByRole('button', { name: '查看文件：notes.txt' }).click()
  await expect(page.locator('.attachment-modal[open] .attachment-modal-text')).toContainText('已知三角形 ABC，AB=5')
  await page.mouse.click(5, 5)
  await expect(page.locator('.attachment-modal[open]')).toHaveCount(0)

  // Remove attachments using top-right × buttons.
  await page.getByRole('button', { name: '删除 fig1.png' }).click()
  await expect(page.locator('.composer .attachment-tile.is-image')).toHaveCount(1)
  await page.getByRole('button', { name: '删除 fig2.png' }).click()
  await page.getByRole('button', { name: '删除 notes.txt' }).click()
  await expect(page.locator('.composer .attachment-tile')).toHaveCount(0)
})

test('the gallery filters topics and retains a pinned session', async ({ page }) => {
  const state = await mockServices(page)
  state.records[2].tags = ['立体几何']
  state.records[0].thumbnail = '/design/orbit.svg'
  await page.goto('/login')
  await signIn(page)
  await page.getByRole('button', { name: '缩略图墙' }).click()
  await expect(page.locator('.wall-featured .dashboard-session-media img')).toHaveCSS('object-fit', 'contain')
  await page.getByLabel('按题型筛选').selectOption('立体几何')
  await expect(page.locator('.wall>li')).toHaveCount(1)
  await page.getByRole('button', { name: '收藏置顶 空间题' }).click()
  await expect(page.getByRole('button', { name: '收藏置顶 空间题' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.locator('.session-list>li').first()).toContainText('空间题')
})
