import { test, expect } from '@playwright/test'

const testAccount = { id: 'design-user', name: '数学探索者', email: 'math@example.test', model: 'test' }
const sampleSessions = ['三角形与高线', '圆与切线', '二次函数与直线的交点', '等腰三角形的中线', '平行四边形的对角线']
  .map((name, index) => ({
    id: `session-${index}`, name, mode: 'geometry', messages: [], report: null,
    updated: `2026-11-0${9 - index} 09:30:00.000Z`,
  }))

async function mockServices(page, authenticated = false) {
  if (authenticated) {
    const token = `x.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.x`
    await page.addInitScript(auth => {
      localStorage.setItem('pocketbase_auth.session.fixture', JSON.stringify({ ...auth, signedInAt: Date.now() }))
      localStorage.setItem('pocketbase_auth.active', JSON.stringify('fixture'))
    }, { token, record: testAccount })
  }
  await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: 'http://pb.test' } }))
  await page.route('**/api/status', route => route.fulfill({ json: { configured: true, model: 'test' } }))
  await page.route('**/api/models', route => route.fulfill({ json: [
    { id: 'test', label: '数学模型', gateway: false },
    { id: 'via-gateway', label: '推理模型（网关）', gateway: true },
  ] }))
  await page.route('**/api/providers', route => route.fulfill({ json: [] }))
  await page.route('**/api/gateway', route => route.fulfill({ json: { items: [
    { id: 'via-gateway', label: '推理模型', endpoint: 'https://gateway.example.test/v1' },
  ] } }))
  await page.route('http://pb.test/**', route => route.fulfill({ json: route.request().url().includes('/usage/summary')
    ? {
        requests: 21, sessions: sampleSessions.length, tokens: 7826, gatewayMonth: { models: [] },
        days: [1, 4, 0, 2, 5, 3, 6].map((requests, index) => ({ date: `2026-11-0${index + 3}`, requests })),
        models: [{ model: 'test', requests: 21, tokens: 7826 }],
      }
    : { page: 1, perPage: 100, totalItems: sampleSessions.length, totalPages: 1, items: sampleSessions } }))
  await page.route('**/deployggb.js', route => route.fulfill({ contentType: 'application/javascript', body: `window.GGBApplet=class {
    constructor(options){this.options=options;window.injectCount=(window.injectCount||0)+1} setHTML5Codebase(){}
    inject(){this.options.appletOnLoad({setXML(){},evalCommandCAS(){return "2"},setErrorDialogsActive(){},setSize(w,h){window.lastBoardSize=[w,h]},setAxesVisible(){},setGridVisible(){},getAllObjectNames(){return []},getXML(){return '<geogebra><construction/></geogebra>'},evalCommand(command){window.lastCommand=command;return true}})}
  }` }))
}

test('home rotation updates the example without moving the composer or overwriting a custom question', async ({ page }) => {
  await mockServices(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const question = page.locator('#landing-question')
  const figure = page.locator('#example')
  const angle = figure.getByRole('slider', { name: '旋转角度' })
  await expect(angle).toHaveValue('300')
  await expect(page.getByRole('button', { name: /圆的旋转曲面/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#landing-mode')).toHaveValue('3d')
  await expect(figure).toBeInViewport({ ratio: 1 })
  await expect(figure).toHaveCSS('animation-name', 'none')
  await page.evaluate(() => document.fonts.ready)
  const before = await question.boundingBox()
  expect(before.x + before.width).toBeLessThanOrEqual((await figure.boundingBox()).x)
  await angle.press('ArrowRight')
  await expect(question).toHaveValue(/301°/)
  const after = await question.boundingBox()
  for (const key of ['x', 'y', 'width', 'height']) expect(after[key]).toBeCloseTo(before[key], 0)
  await question.fill('画出一个绕 z 轴旋转的圆')
  await angle.press('End')
  await expect(angle).toHaveAttribute('aria-valuetext', /360/)
  await figure.getByRole('button', { name: '复位' }).click()
  await expect(angle).toHaveValue('300')
  await expect(question).toHaveValue('画出一个绕 z 轴旋转的圆')
})

test('home tool changes follow the example until the visitor edits the question', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  const mode = page.locator('#landing-mode')
  const question = page.locator('#landing-question')
  await mode.selectOption('geometry')
  await expect(question).toHaveValue(/直径/)
  await mode.selectOption('probability')
  await expect(question).toHaveValue(/正态分布/)
  await expect(page.locator('#example canvas')).toHaveCount(0)
  await question.fill('保留我的题目')
  await mode.selectOption('cas')
  await expect(question).toHaveValue('保留我的题目')
  await page.getByRole('button', { name: /圆中的直角/ }).click()
  await expect(question).toHaveValue(/直径/)
  await page.getByRole('button', { name: '恢复我的题目' }).click()
  await expect(mode).toHaveValue('cas')
  await expect(question).toHaveValue('保留我的题目')
})

test('home asks before replacing a guest draft in the same calculator', async ({ page }) => {
  await mockServices(page)
  await page.goto('/try?mode=3d')
  const input = page.locator('#math-prompt')
  await input.fill('还没写完的题目')
  for (const replace of [false, true]) {
    await page.goto('/')
    const prompt = await page.locator('#landing-question').inputValue()
    await page.getByRole('button', { name: '带到画板' }).click()
    const dialog = page.getByRole('dialog', { name: '替换未发送的题目？' })
    await expect(dialog).toBeVisible({ timeout: 3000 })
    await dialog.getByRole('button', { name: replace ? '替换题目' : '取消' }).click()
    await expect(input).toHaveValue(replace ? prompt : '还没写完的题目')
  }
})

test('home classroom keeps the question visible when storage is unavailable', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'aiggb.landing-draft') throw new DOMException('Storage disabled')
      original.call(this, key, value)
    }
  })
  await page.getByRole('button', { name: /圆中的直角/ }).click()
  await page.getByRole('button', { name: '课堂演示' }).click()
  await page.locator('.circle-lesson').getByRole('button', { name: '带到画板' }).click()
  const editor = page.getByRole('dialog', { name: '把问题带到画板' })
  await editor.getByRole('textbox').fill('保留课堂上的题目')
  await editor.getByRole('button', { name: '打开画板' }).click()
  await expect(editor.getByRole('alert')).toContainText('无法保存题目', { timeout: 2000 })
  await expect(editor.getByRole('textbox')).toHaveValue('保留课堂上的题目')
})

test('home section links and the command palette fit beside account controls at the desktop breakpoint', async ({ page }) => {
  await mockServices(page, true)
  await page.setViewportSize({ width: 861, height: 720 })
  await page.goto('/')
  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'AI GeoGebra 首页' })).toHaveAttribute('href', '/')
  await expect(header.getByRole('link', { name: '使用指南' })).toHaveAttribute('href', '/help')
  await expect(header.getByRole('button', { name: testAccount.name })).toBeVisible()
  const command = header.getByRole('button', { name: '打开快捷命令面板' })
  await command.click()
  const search = page.getByRole('combobox', { name: '搜索命令或会话' })
  await expect(search).toBeFocused()
  await search.press('Escape')
  await expect(command).toBeFocused()
  await header.getByRole('link', { name: '互动例题' }).click()
  await expect(page.locator('#examples')).toBeInViewport()
  await header.getByRole('link', { name: '数学工具' }).click()
  await expect(page.locator('#modules')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(861)
})

test('home mobile geometry supports dragging the center, keyboard changes and correct chord lengths', async ({ page }) => {
  await mockServices(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 820 })
  await page.goto('/')
  await page.getByRole('button', { name: '打开导航' }).click()
  const navigation = page.getByRole('dialog', { name: '导航菜单' })
  await navigation.getByRole('link', { name: '互动例题' }).click()
  await expect(navigation).toBeHidden()
  const tile = page.getByRole('button', { name: /圆中的直角/ })
  await tile.click()
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  const figure = page.locator('#example')
  const angle = figure.getByRole('slider', { name: '圆心角' })
  await expect(angle).toBeFocused()
  await expect(angle).toHaveValue('58')
  for (let i = 0; i < 4; i++) await angle.press('ArrowLeft')
  await expect(angle).toHaveAttribute('aria-valuetext', /AP 与半径之比 1\.78，BP 与半径之比 0\.91/)
  const grip = figure.locator('.plot-grip')
  await expect(grip).toHaveCSS('touch-action', 'none')
  await expect(figure.getByRole('img', { name: /∠BOP/ })).not.toHaveCSS('touch-action', 'none')
  const { x, y, width, height } = await grip.boundingBox()
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 - 45, y + height / 2, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => Number(await angle.inputValue())).toBeGreaterThan(54)
  await angle.press('End')
  await expect(angle).toHaveAttribute('aria-valuetext', /165.*90.*0\.26.*1\.98/)
  await expect(figure).toContainText('∠APB = 90°')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('home classroom keeps the angle square, dismisses one dialog at a time and opens an editable draft', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  await page.getByRole('button', { name: /圆中的直角/ }).click()
  const trigger = page.getByRole('button', { name: '课堂演示' })
  await trigger.click()
  const lesson = page.getByRole('dialog', { name: '点 P 在移动，哪个角始终不变？' })
  const point = lesson.getByRole('slider', { name: /移动点 P/ })
  await expect(point).toHaveAttribute('aria-valuenow', '58')
  for (const [key, value] of [['Home', '15'], ['End', '165']]) {
    await point.press(key)
    await expect(point).toHaveAttribute('aria-valuenow', value)
    const [a, p, b] = await lesson.locator('.lesson-triangle').evaluate(el => Array.from(el.points, ({ x, y }) => ({ x, y })))
    expect((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)).toBeCloseTo(0, 1)
  }
  await lesson.getByRole('button', { name: '还原图形' }).click()
  await expect(point).toHaveAttribute('aria-valuenow', '58')
  await lesson.getByRole('button', { name: '查看证明' }).click()
  const proof = page.getByRole('dialog', { name: '为什么总是直角？' })
  await expect(proof).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(proof).toBeHidden()
  await expect(lesson).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await lesson.getByRole('button', { name: '带到画板' }).click()
  const draft = page.getByRole('dialog', { name: '把问题带到画板' })
  await draft.getByRole('textbox').fill('作以 AB 为直径的圆，标出点 P')
  await draft.getByRole('button', { name: '打开画板' }).click()
  await expect(page).toHaveURL(/\/try\?mode=geometry$/)
  await expect(page.locator('#math-prompt')).toHaveValue('作以 AB 为直径的圆，标出点 P')
})

test('home graph distinguishes the tangent from zero or two intersections and opens a private probability draft', async ({ page }) => {
  await mockServices(page, true)
  await page.goto('/')
  const figure = page.locator('#example')
  const slider = figure.getByRole('slider')
  await page.getByRole('button', { name: /直线与抛物线/ }).click()
  await slider.press('Home')
  await expect(figure).toContainText('0 个交点')
  for (let i = 0; i < 10; i++) await slider.press('ArrowRight')
  await expect(slider).toHaveValue('0')
  await expect(figure).toContainText('1 个交点')
  await slider.press('End')
  await expect(figure).toContainText('2 个交点')
  await page.getByRole('button', { name: /正态分布的面积/ }).click()
  await expect(slider).toHaveValue('1.96')
  await expect(figure).toContainText('97.50%')
  const question = page.locator('#landing-question')
  const prompt = await question.inputValue()
  expect(prompt).toContain('1.96')
  await question.press('Enter')
  await expect(page).toHaveURL(/\/workspace\?draft=[^&]+&mode=probability$/)
  await expect(page.locator('#math-prompt')).toHaveValue(prompt)
  await expect(page.locator('.transcript article')).toHaveCount(0)
})

test('home keyboard shortcuts, skip link and all six math tools are available to guests', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  const main = page.getByRole('main')
  await expect(main).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: '跳到主要内容' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(main).toBeFocused()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: '快捷命令面板' })).toBeVisible()
  await page.keyboard.press('Escape')
  const tools = page.locator('#modules').getByRole('button')
  await expect(tools).toHaveCount(6)
  await tools.filter({ hasText: '函数绘图' }).press('Enter')
  await expect(page).toHaveURL(/\/try\?mode=graphing$/)
  await expect(page.getByRole('button', { name: '绘图', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#math-prompt')).not.toHaveValue('')
})

test('mobile tabs preserve the board and draft; navigation and theme work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockServices(page)
  await page.goto('/try')
  await expect(page.locator('textarea')).toBeEnabled()
  await expect(page.locator('.conversation')).toHaveCSS('backdrop-filter', /blur/)
  await page.locator('textarea').fill('保留我的作图问题')
  const mounts = await page.evaluate(() => window.injectCount)
  await page.getByRole('button', { name: '画板', exact: true }).click()
  await expect(page.locator('.board-frame')).toBeVisible()
  await expect(page.locator('.board-host')).toHaveCSS('filter', 'none')
  await expect(page.locator('.conversation')).toBeHidden()
  await page.getByRole('button', { name: '对话', exact: true }).click()
  await expect(page.locator('textarea')).toHaveValue('保留我的作图问题')
  expect(await page.evaluate(() => window.injectCount)).toBe(mounts)
  await page.getByRole('button', { name: '切换深色' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const menu = page.getByRole('button', { name: '打开导航' })
  await menu.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('dialog', { name: '导航菜单' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeFocused()
  await page.screenshot({ path: 'test-results/redesign-mobile.png' })

  await page.setViewportSize({ width: 844, height: 390 })
  await page.getByRole('button', { name: '画板', exact: true }).click()
  const stage = page.locator('.stage')
  await expect.poll(() => stage.evaluate(panel => {
    return panel.querySelector('.log').getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom
  })).toBe(true)
})

test('desktop settings open separate pages and accept old section links', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockServices(page, true)
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/settings\/models$/)
  const main = page.getByRole('main')
  const nav = main.getByRole('navigation', { name: '设置分类' })
  await expect(nav.getByRole('group', { name: '工作区' }).getByRole('link', { name: '模型偏好' })).toHaveAttribute('aria-current', 'page')
  await expect(main.getByRole('heading', { name: '模型偏好' })).toBeVisible()
  await expect(main.getByRole('heading', { name: '账户安全' })).toHaveCount(0)
  await nav.getByRole('link', { name: '账户安全' }).click()
  await expect(page).toHaveURL(/\/settings\/security$/)
  await expect(main.getByRole('heading', { name: '账户安全' })).toBeVisible()
  const title = await main.getByRole('heading', { name: '账户设置', exact: true }).boundingBox()
  const profile = await main.getByRole('region', { name: '个人资料' }).boundingBox()
  expect(title.x + title.width).toBeLessThan(profile.x)
  await expect(main.getByRole('region', { name: '登录安全' }).getByRole('button', { name: '修改密码' })).toBeVisible()
  await expect(main.getByRole('heading', { name: '模型偏好' })).toHaveCount(0)
  await page.reload()
  await expect(nav.getByRole('link', { name: '账户安全' })).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(page).toHaveURL(/\/settings\/models$/)
  await page.goto('/settings#data')
  await expect(page).toHaveURL(/\/settings\/data$/)
  await expect(main.getByRole('heading', { name: '数据管理' })).toBeVisible()
  await expect(main.getByRole('button', { name: '删除账号' })).toBeVisible()
})

test('mobile settings navigate from the category list to a detail page and back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockServices(page, true)
  await page.goto('/settings')
  const nav = page.getByRole('navigation', { name: '设置分类' })
  await expect(nav).toBeVisible()
  await expect(page.getByRole('heading', { name: '模型偏好' })).toHaveCount(0)
  await nav.getByRole('link', { name: /数据管理/ }).click()
  await expect(page).toHaveURL(/\/settings\/data$/)
  await expect(page.getByRole('heading', { name: '数据管理' })).toBeVisible()
  await expect(nav).toBeHidden()
  await page.getByRole('link', { name: '返回设置' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(nav).toBeVisible()
})

test('model settings save the selection, show connection results, and collapse gateway details', async ({ page }) => {
  await mockServices(page, true)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.route('**/api/providers', route => route.fulfill({ json: [{
    id: 'ecnu-fixture', name: 'ECNU', baseUrl: 'https://chat.ecnu.edu.cn/open/api/v1', protocol: 'openai',
    models: ['ecnu-max', 'ecnu-plus'].map(id => ({ id, label: id })),
  }] }))
  const savedModels = []
  await page.route('http://pb.test/api/collections/users/records/design-user', async route => {
    const { model } = route.request().postDataJSON()
    savedModels.push(model)
    await route.fulfill({ json: { ...testAccount, model } })
  })
  await page.route('**/api/models/test', route => route.fulfill({ json: { ok: true, latencyMs: 37 } }))
  await page.goto('/settings/models')
  const model = page.getByRole('button', { name: /^默认模型/ })
  await expect(model).toHaveAccessibleName('默认模型 数学模型')
  expect((await model.boundingBox()).width).toBeGreaterThanOrEqual(200)
  await model.click()
  const list = page.getByRole('listbox', { name: '可用模型' })
  await expect(list.getByRole('group', { name: 'ECNU' }).getByRole('option')).toHaveCount(2)
  await expect(list.getByRole('group', { name: '平台试用' })).toBeVisible()
  await page.screenshot({ path: 'test-results/settings-default-model-picker-desktop.png' })
  const search = page.getByRole('combobox', { name: '搜索模型' })
  await search.fill('via-gateway')
  await expect(list.getByRole('option')).toHaveCount(1)
  await search.press('Enter')
  await expect(page.getByText('默认模型已保存，下次请求生效')).toBeVisible()
  await expect(model).toHaveAccessibleName('默认模型 推理模型（网关）')
  expect(savedModels).toEqual(['via-gateway'])
  await page.getByRole('button', { name: '测试连接 推理模型' }).click()
  await expect(page.getByText('已连通，37 ms')).toBeVisible()
  const endpoint = page.getByText('https://gateway.example.test/v1')
  await expect(endpoint).toBeHidden()
  await page.getByText('网关详情').click()
  await expect(endpoint).toBeVisible()
})

test('a personal Claude provider can be discovered, selected and used to draw', async ({ page }) => {
  await mockServices(page, true)
  await page.route('http://pb.test/api/collections/sessions/records', route => route.fulfill({ json: { id: 'saved', name: '画原点 A' } }))
  const id = 'privateclaude01'
  const key = 'test-key-for-personal-claude'
  const model = 'claude-fixture'
  const fast = 'claude-fixture-fast'
  const available = [{ id: model, label: 'Claude Fixture' }, { id: fast, label: 'Claude Fixture Fast' }]
  const secondary = { id: 'routerfixture01', name: 'OpenRouter', protocol: 'openai', models: [{ id: 'router/math', label: '数学助手' }] }
  let saved
  let draws = 0
  let finishSwitch
  const waitForSwitch = new Promise(resolve => { finishSwitch = resolve })
  await page.route('**/api/models', route => route.fulfill({ json: [] }))
  await page.route('**/api/providers/discover', route => {
    expect(route.request().postDataJSON()).toMatchObject({ baseUrl: 'https://api.anthropic.com/v1', protocol: 'anthropic', apiKey: key })
    return route.fulfill({ json: available })
  })
  await page.route('**/api/providers', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: saved ? [saved, secondary] : [] })
    const { name, baseUrl, protocol, models, apiKey } = route.request().postDataJSON()
    expect(apiKey).toBe(key)
    saved = { id, name, baseUrl, protocol, models }
    return route.fulfill({ status: 201, json: saved })
  })
  await page.route('http://pb.test/api/collections/users/records/design-user', async route => {
    const patch = route.request().postDataJSON()
    if (patch.model === `personal:${id}:${fast}`) await waitForSwitch
    return route.fulfill({ json: { ...testAccount, ...patch } })
  })
  await page.route(`**/api/providers/${id}/test`, route => {
    expect(route.request().postDataJSON()).toEqual({ model })
    return route.fulfill({ json: { ok: true, latencyMs: 42 } })
  })
  await page.route(`**/api/providers/${id}/messages`, route => {
    const request = route.request()
    const body = request.postDataJSON()
    expect(body.model).toBe(fast)
    expect(request.headers()['x-api-key']).not.toBe(key)
    expect(request.headers()['x-pb-token']).toBeTruthy()
    const first = draws++ === 0
    if (first) expect(body.tool_choice).toMatchObject({ type: 'auto' })
    const events = [
      { type: 'message_start', message: { id: 'msg_test', type: 'message', role: 'assistant', model: fast, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } },
      { type: 'content_block_start', index: 0, content_block: first ? { type: 'tool_use', id: 'toolu_test', name: 'applyCommands', input: {} } : { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: first ? { type: 'input_json_delta', partial_json: '{"commands":["A=(0,0)"]}' } : { type: 'text_delta', text: '个人模型已完成作图。' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'message_delta', delta: { stop_reason: first ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 3 } },
      { type: 'message_stop' },
    ]
    return route.fulfill({ contentType: 'text/event-stream', body: events.map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('') })
  })

  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/settings/models')
  const main = page.getByRole('main')
  await expect(main.locator('.advanced summary')).toHaveText('高级设置：自定义模型供应商')
  await main.locator('.advanced summary').click()
  await main.getByRole('button', { name: '添加供应商', exact: true }).click()
  await main.getByLabel('供应商预设').selectOption('Claude（Anthropic）')
  await expect(main.getByLabel('API 基础地址')).toHaveValue('https://api.anthropic.com/v1')
  await expect(main.getByLabel('API 协议')).toHaveValue('anthropic')
  await main.getByLabel('API Key', { exact: true }).fill(key)
  await main.getByRole('button', { name: '获取模型列表' }).click()
  await expect(main.getByText('已获取 2 个模型')).toBeVisible()
  await main.getByLabel('API Key', { exact: true }).blur()
  await page.screenshot({ path: 'test-results/provider-form-desktop.png', fullPage: true })
  await main.getByRole('button', { name: '保存供应商' }).click()
  const selection = main.getByRole('button', { name: /^默认模型/ })
  await expect(selection).toHaveAccessibleName('默认模型 选择模型')
  await selection.click()
  await main.getByRole('group', { name: 'Claude（Anthropic）' }).getByRole('option', { name: 'Claude Fixture claude-fixture', exact: true }).click()
  await expect(main.getByText('默认模型已保存，下次请求生效')).toBeVisible()
  await main.getByRole('button', { name: /^测试连接 Claude Fixture/ }).click()
  await expect(main.getByText('已连通，42 ms')).toBeVisible()
  await main.getByRole('button', { name: /编辑 Claude/ }).click()
  await expect(main.getByLabel('API Key', { exact: true })).toHaveValue('')
  await main.getByRole('button', { name: '取消', exact: true }).click()
  await page.getByRole('link', { name: '作图工作区', exact: true }).click()
  const picker = page.getByRole('button', { name: /^当前模型/ })
  await expect(picker).toContainText('Claude Fixture · Claude（Anthropic）')
  await page.getByLabel('描述你的问题').fill('画原点 A')
  const draw = page.getByRole('button', { name: '作图', exact: true })
  await picker.click()
  const search = page.getByRole('combobox', { name: '搜索模型' })
  const list = page.getByRole('listbox', { name: '可用模型' })
  await expect(list.getByRole('group', { name: 'Claude（Anthropic）' })).toBeVisible()
  await expect(list.getByRole('group', { name: 'OpenRouter' })).toBeVisible()
  await page.screenshot({ path: 'test-results/workspace-model-picker-desktop.png' })
  await search.fill('claude fixture')
  await expect(list.getByRole('option')).toHaveCount(2)
  await search.press('ArrowDown')
  await search.press('Enter')
  await expect(picker).toHaveAttribute('aria-disabled', 'true')
  await expect(draw).toBeDisabled()
  finishSwitch()
  await expect(picker).toContainText('Claude Fixture Fast')
  await expect(picker).toBeFocused()
  await draw.click()
  await expect(page.getByText('个人模型已完成作图。')).toBeVisible()
  expect(await page.evaluate(() => window.lastCommand)).toBe('A=(0,0)')
  expect(draws).toBe(2)
})

test('the workspace can search a large model list and pick a first model on mobile', async ({ page }) => {
  await mockServices(page, true)
  await page.setViewportSize({ width: 320, height: 820 })
  const provider = 'routerfixture01'
  await page.route('**/api/models', route => route.fulfill({ json: [{ id: 'trial-model', label: '试用模型', gateway: true }] }))
  await page.route('**/api/providers', route => route.fulfill({ json: [
    { id: 'privateclaude01', name: 'Claude', protocol: 'anthropic', models: [{ id: 'claude-main', label: 'Claude 主模型' }] },
    { id: provider, name: 'OpenRouter', protocol: 'openai', models: Array.from({ length: 64 }, (_, index) => ({ id: `orbit-${index}`, label: `数学模型 ${index}` })) },
  ] }))
  const saved = []
  await page.route('http://pb.test/api/collections/users/records/design-user', route => {
    const patch = route.request().postDataJSON()
    saved.push(patch.model)
    return route.fulfill({ json: { ...testAccount, ...patch } })
  })

  await page.goto('/workspace')
  await expect(page.getByLabel('描述你的问题')).toBeEnabled()
  const picker = page.getByRole('button', { name: /^当前模型/ })
  await expect(picker).toContainText('选择模型')
  await picker.click()
  const search = page.getByRole('combobox', { name: '搜索模型' })
  const list = page.getByRole('listbox', { name: '可用模型' })
  await expect(search).toBeFocused()
  await expect(list.getByRole('group', { name: '平台试用' }).getByRole('option', { name: /试用模型/ })).toHaveCount(1)
  expect(await list.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.screenshot({ path: 'test-results/workspace-model-picker-mobile.png' })
  await search.fill('没有这个模型')
  await expect(page.getByRole('status').filter({ hasText: '未找到匹配的模型' })).toBeVisible()
  await search.press('Escape')
  await expect(search).toBeHidden()
  await expect(picker).toBeFocused()
  expect(saved).toEqual([])

  await picker.click()
  await expect(search).toHaveValue('')
  await search.fill('OPENROUTER orbit-52')
  await expect(list.getByRole('option')).toHaveCount(1)
  await list.getByRole('option', { name: /数学模型 52/ }).click()
  await expect(picker).toContainText('数学模型 52 · OpenRouter')
  expect(saved).toEqual([`personal:${provider}:orbit-52`])
})

test('mobile custom providers can save a manual model when discovery is unavailable', async ({ page }) => {
  await mockServices(page, true)
  await page.setViewportSize({ width: 320, height: 850 })
  await page.route('**/api/providers/discover', route => route.fulfill({ status: 422, json: { error: '该接口未提供模型列表' } }))
  await page.route('**/api/providers', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: [] })
    const { apiKey, ...provider } = route.request().postDataJSON()
    expect(apiKey).toBe('fixture-custom-key')
    expect(provider.models).toEqual([{ id: 'my-math-model', label: 'my-math-model' }])
    return route.fulfill({ status: 201, json: { id: 'custommath00001', ...provider } })
  })
  await page.goto('/settings/models')
  const main = page.getByRole('main')
  await main.locator('.advanced summary').click()
  await main.getByRole('button', { name: '添加供应商', exact: true }).click()
  await main.getByLabel('供应商名称').fill('自定义数学接口')
  await main.getByLabel('API 基础地址').fill('https://api.example.com/custom/v1')
  await main.getByLabel('API Key', { exact: true }).fill('fixture-custom-key')
  await main.getByRole('button', { name: '获取模型列表' }).click()
  await expect(main.getByRole('alert')).toHaveText('该接口未提供模型列表')
  await main.getByLabel('手动添加的模型 ID').fill('my-math-model')
  await main.getByRole('button', { name: '添加模型' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await main.getByRole('button', { name: '保存供应商' }).click()
  await expect(main.getByText('自定义数学接口', { exact: true })).toBeVisible()
})

test('security forms open individually and data actions remain available', async ({ page }) => {
  await mockServices(page, true)
  await page.route('http://pb.test/api/collections/users/records/design-user', route => route.fulfill({
    json: { ...testAccount, ...route.request().postDataJSON() },
  }))
  await page.goto('/settings/security')
  const main = page.getByRole('main')
  await expect(main.getByLabel('昵称')).toHaveCount(0)
  await main.getByRole('button', { name: '编辑昵称' }).click()
  await main.getByLabel('昵称').fill('几何观察者')
  await main.getByRole('button', { name: '保存昵称' }).click()
  await expect(main.getByText('昵称已更新')).toBeVisible()
  await expect(main.getByText('几何观察者')).toBeVisible()
  await main.getByRole('button', { name: '更换邮箱' }).click()
  await expect(main.getByLabel('新邮箱', { exact: true })).toBeVisible()
  await main.getByRole('button', { name: '修改密码' }).click()
  await expect(main.getByLabel('新邮箱', { exact: true })).toHaveCount(0)
  await expect(main.getByLabel('当前密码')).toBeVisible()
  await main.getByRole('link', { name: '数据管理' }).click()
  const download = page.waitForEvent('download')
  await main.getByRole('button', { name: '导出全部会话' }).click()
  expect((await download).suggestedFilename()).toBe('aiggb-sessions.json')
  await expect(main.getByText('已导出全部会话')).toBeVisible()
  await main.getByRole('button', { name: '清空本机缓存' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('登录状态会保留')
  await page.keyboard.press('Escape')
  await main.getByRole('button', { name: '删除账号' }).click()
  await expect(dialog).toContainText('云端会话和用量记录')
  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(main.getByRole('button', { name: '删除账号' })).toBeFocused()
  await expect(page).toHaveURL(/\/settings\/data$/)
})

test('public legal pages switch documents and follow chapter links', async ({ page }) => {
  await mockServices(page)
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto('/privacy')
  const main = page.getByRole('main')
  const tabs = main.getByRole('navigation', { name: '法律文件' })
  const contents = main.getByRole('navigation', { name: '本页目录' })
  const services = main.getByRole('heading', { name: '发送问题和使用第三方服务' })
  await expect(tabs.getByRole('link', { name: '隐私政策' })).toHaveAttribute('aria-current', 'page')
  await expect(contents.getByRole('link', { name: '我们处理哪些信息' })).toHaveAttribute('aria-current', 'location')

  await contents.getByRole('link', { name: '发送问题和使用第三方服务' }).press('Enter')
  await expect(page).toHaveURL(/\/privacy#privacy-services$/)
  await expect(services).toBeFocused()
  await expect(services).toBeInViewport()
  await page.reload()
  await expect(services).toBeInViewport()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(contents.getByRole('link', { name: '未成年人及政策更新' })).toHaveAttribute('aria-current', 'location')

  await tabs.getByRole('link', { name: '用户协议' }).click()
  await expect(page).toHaveURL(/\/terms$/)
  await expect(main.getByRole('heading', { name: '用户协议' })).toBeVisible()
  await expect(contents.getByRole('link', { name: '联系与争议' })).toHaveAttribute('href', '#terms-contact')
  await expect(main.locator('time')).toHaveAttribute('datetime', '2026-12-12')
  await expect(main.getByRole('link', { name: '数据管理' })).toHaveAttribute('href', '/settings/data')
  await expect(main.locator('.legal-contact a')).toHaveAttribute('href', 'mailto:2744363348@qq.com')
})

for (const width of [1440, 768, 390, 320]) {
  test(`account and data pages fit at ${width}px`, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await mockServices(page, true)
    await page.setViewportSize({ width, height: 960 })
    for (const route of ['/', '/dashboard', '/settings', '/settings/models', '/settings/security', '/settings/data', '/login', '/register', '/forgot', '/privacy', '/terms', '/missing-page']) {
      if (route === '/login') await page.addInitScript(() => localStorage.removeItem('pocketbase_auth.active'))
      await page.goto(route)
      await expect(page.locator('main')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      if (route === '/dashboard') {
        const reminder = page.getByRole('dialog', { name: '试用额度提醒' })
        await expect(reminder).toBeVisible()
        expect(await reminder.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(false)
        await reminder.getByRole('button', { name: '关闭' }).click()
        await expect(page.locator('.session-list')).toContainText('三角形与高线')
        const main = page.getByRole('main')
        await expect(main.getByRole('listitem', { name: '2026-11-09，6 次请求' })).toBeVisible()
        const history = await main.getByRole('region', { name: '历史会话' }).boundingBox()
        const trend = await main.getByRole('region', { name: '近 7 天请求' }).boundingBox()
        expect(trend.y + trend.height).toBeLessThan(history.y)
        expect(trend.width).toBeCloseTo(history.width, 0)
        const columns = main.locator('.dashboard-session-head')
        if (width > 680) await expect(columns).toBeVisible()
        else await expect(columns).toBeHidden()
        const search = main.getByRole('searchbox', { name: '搜索会话' })
        await search.fill('不存在')
        await expect(page.getByText('没有找到相关会话')).toBeVisible()
        await search.fill('')
        await search.blur()
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      }
      if (route === '/settings/models') {
        const picker = page.getByRole('button', { name: /^默认模型/ })
        await expect(picker).toBeVisible()
        expect((await picker.boundingBox()).width).toBeGreaterThanOrEqual(140)
        await picker.click()
        const search = page.getByRole('combobox', { name: '搜索模型' })
        await expect(search).toBeFocused()
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
        if (width === 390) await page.screenshot({ path: 'test-results/settings-default-model-picker-mobile.png' })
        await search.press('Escape')
        await expect(picker).toBeFocused()
      }
      if (['/login', '/register', '/forgot'].includes(route)) {
        const main = page.getByRole('main')
        const home = page.getByRole('link', { name: 'AI GeoGebra 首页' })
        const showcase = page.locator('.auth-showcase')
        await expect(home).toBeVisible()
        const form = await main.boundingBox()
        expect(form.width).toBeLessThanOrEqual(420)
        const contentWidth = await page.evaluate(() => document.documentElement.clientWidth)
        if (route !== '/forgot') {
          await expect(main.getByRole('link', { name: route === '/login' ? '注册' : '登录', exact: true })).toBeVisible()
        }
        if (width === 1440 && route !== '/forgot') {
          await expect(showcase).toBeVisible()
          const panel = await showcase.boundingBox()
          expect(form.x + form.width).toBeLessThan(panel.x)
          expect(panel.width).toBeCloseTo(contentWidth / 2, 0)
          expect(panel.height).toBeGreaterThanOrEqual(960)
        } else {
          await expect(showcase).toBeHidden()
          expect(form.x + form.width / 2).toBeCloseTo(contentWidth / 2, 0)
        }
      }
      if (width === 1440 || width === 390) await page.screenshot({ path: `test-results/redesign-${route.slice(1).replaceAll('/', '-')}-${width}.png`, fullPage: true })
    }
    expect(errors).toEqual([])
  })
}

test('landing prompt follows the selected module into a trial and is consumed once', async ({ page }) => {
  await mockServices(page)
  await page.goto('/')
  await page.locator('#landing-mode').selectOption('graphing')
  const question = page.locator('#landing-question')
  await question.fill('画出 y=x²')
  await question.press('Shift+Enter')
  await question.pressSequentially('x > 0')
  await question.press('Enter')
  await expect(page).toHaveURL(/\/try\?mode=graphing$/)
  await expect(page.locator('#math-prompt')).toHaveValue('画出 y=x²\nx > 0')
  await expect(page.locator('.transcript article')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('aiggb.landing-draft'))).toBeNull()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  for (let round = 0; round < 2; round++) {
    for (const mode of ['3d', 'probability', 'scientific', 'graphing', 'cas', 'geometry']) {
      await page.locator('.modes button').nth(['geometry','3d','probability','scientific','graphing','cas'].indexOf(mode)).click()
      await expect(page.locator('.workbench')).toHaveAttribute('data-mode', mode)
      await expect(page.locator('#composer-board-status')).toHaveCount(0)
    }
  }
  expect(errors).toEqual([])
})
