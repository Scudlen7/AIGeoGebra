import { test, expect } from '@playwright/test'
import { mkdir, appendFile } from 'node:fs/promises'
import { mathCases } from '../math-cases.mjs'

const live = process.env.LIVE_LLM === '1'
const enabled = live || process.env.LIVE_GEOGEBRA === '1'
const labels = { geometry: '几何', '3d': '3D', probability: '概率', scientific: '计算器', graphing: '绘图', cas: 'CAS' }

for (const mode of Object.keys(labels)) {
  test.describe(`${mode} real GeoGebra acceptance`, () => {
    test.skip(!enabled, 'Opt in with LIVE_GEOGEBRA=1 or LIVE_LLM=1; live LLM calls use the configured local model.')
    let page, context, model
    test.beforeAll(async ({ browser }) => {
      test.setTimeout(180000)
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      page = await context.newPage()
      // Use guest mode: live model testing must not write to an existing account.
      await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: '' } }))
      await page.goto('/try')
      if (mode !== 'geometry') await page.getByRole('button', { name: labels[mode], exact: true }).click()
      await expect(page.locator('.conversation textarea')).toBeEnabled({ timeout: 120000 })
      await expect(page.locator('#composer-board-status')).toHaveCount(0, { timeout: 120000 })
      model = (await (await page.request.get('/api/status')).json()).model
      if (live) expect(model).toBeTruthy()
    })
    test.afterAll(async () => { await context?.close() })
    if (mode === 'geometry') {
      test('wheel zooms on first hover without a board click', async () => {
        const input = page.locator('.conversation textarea')
        const canvas = page.locator('.board-host .EuclidianPanel canvas').first()
        const scale = () => page.evaluate(() => JSON.parse(window.__aiggb.getApi().getViewProperties()).invXscale)
        // The initial drawer collapse changes the viewport and focuses the canvas.
        await expect.poll(() => canvas.evaluate(node => node.clientWidth)).toBeGreaterThanOrEqual(450)
        await input.focus()
        await canvas.hover()
        await expect(input).toBeFocused()
        const initial = await scale()
        await page.mouse.wheel(0, -120)
        await expect.poll(scale).toBeLessThan(initial)
        await page.mouse.wheel(0, 120)
        await expect.poll(scale).toBeCloseTo(initial, 6)
        await expect(input).toBeFocused()
      })

      test('dynamic construction moves, measures and retains its teaching styles after restore', async () => {
        const report = await page.evaluate(async () => {
          const board = await import('/src/board.ts')
          board.resetBoard()
          return board.executeCommands([
            'A=(0,0)', 'B=(3,4)', 's=Segment(A,B)', 'SetLineStyle(s,2)', 'SetLineThickness(s,6)',
            'SetColor(s,"#3366FF")', 'SetCaption(s,"边长 = %v")', 'ShowLabel(s,true)',
            'a=Slider(1,5,0.1)', 'c=Circle(A,a)', 'P=Point(c)', 'Q=Midpoint(A,P)', 'k=Locus(Q,P)',
            't=Text("边长 = " + s,B)', 'u=Angle(P,A,B)', 'StartAnimation(P,true)',
          ], 'geometry')
        })
        expect(report.results.filter(r => r.status !== 'ok')).toEqual([])
        expect(report.objects.find(o => o.name === 's')).toMatchObject({ command: 'Segment[A, B]', value: '5' })
        const angle = report.objects.find(o => o.name === 'u').value
        expect(angle).toContain('°')
        expect(parseFloat(angle)).toBeCloseTo(Math.atan2(4, 3) * 180 / Math.PI, 8)
        await expect.poll(() => page.evaluate(() => Math.abs(window.__aiggb.getApi().getYcoord('P')))).toBeGreaterThan(0.01)
        const restored = await page.evaluate(async () => {
          const board = await import('/src/board.ts')
          board.executeCommands(['StartAnimation(P,false)'], 'geometry')
          const api = board.getApi()
          const paused = !api.isAnimating('P')
          const xml = board.captureBoard()
          board.resetBoard()
          board.restoreBoard(xml)
          api.setValue('a', 4)
          api.setCoords('B', 6, 8)
          return {
            paused, color: api.getColor('s'), style: api.getLineStyle('s'), width: api.getLineThickness('s'),
            caption: api.getCaption('s'), label: api.getLabelVisible('s'), labelStyle: api.getLabelStyle('s'),
            locus: api.getObjectType('k'), radius: Math.hypot(api.getXcoord('Q'), api.getYcoord('Q')),
            text: board.listObjects().find(o => o.name === 't').value,
          }
        })
        expect(restored.radius).toBeCloseTo(2)
        expect(restored).toMatchObject({ paused: true, color: '#3366FF', style: 2, width: 6,
          caption: '边长 = %v', label: true, labelStyle: 3, locus: 'locus', text: '边长 = 10' })
      })
    }
    if (mode === 'cas') {
      test('a rejected CAS substitution does not block the next assignment after restore', async () => {
        const result = await page.evaluate(async () => {
          const board = await import('/src/board.ts')
          board.resetBoard()
          board.executeCommands(['sq=Expand((x^2-5*x+6)^2)', 'ant=Integral(sq,x)'], 'cas')
          const rejected = board.executeCommands(['bad=Simplify(ant / x = 3 - ant / x = 2)'], 'cas')
          const integral = board.executeCommands(['ans=Integral((x^2-5*x+6)^2,x,2,3)'], 'cas')
          const legacy = board.getApi().getXML()
          const saved = board.captureBoard()
          board.resetBoard()
          board.restoreBoard(legacy)
          const check = board.executeCommands(['checkval=Simplify(30*ans)'], 'cas')
          return {
            failed: rejected.results[0].status, integral: integral.results[0].value,
            clean: !saved.includes('<expression exp="'), check: check.results[0].value,
            names: board.listObjects().map(o => o.name),
          }
        })
        expect(result).toMatchObject({ failed: 'failed', integral: '1 / 30', clean: true, check: '1' })
        expect(result.names).toEqual(expect.arrayContaining(['sq', 'ant', 'ans', 'checkval']))
      })
    }
    for (const fixture of mathCases.filter(item => item.mode === mode)) {
      test(fixture.id + ': ' + fixture.prompt, async ({}, testInfo) => {
        test.setTimeout(180000)
        const result = await page.evaluate(async ({ fixture, live, model }) => {
          const board = await import('/src/board.ts')
          const { runTurn } = await import('/src/chat.ts')
          board.resetBoard()
          const reports = []
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), 120000)
          let error = ''
          try {
            if (live) await runTurn({ mode: fixture.mode, angleUnit: fixture.angleUnit || 'degree', model,
              messages: [{ role: 'user', content: fixture.prompt }], signal: controller.signal,
              onText() {}, onReport(report) { reports.push(report) },
            })
            else reports.push(board.executeCommands(fixture.commands, fixture.mode, { angleUnit: fixture.angleUnit || 'degree', enforceAngle: true }))
          } catch (reason) { error = String(reason) }
          finally { clearTimeout(timeout) }
          const api = board.getApi()
          const values = Object.fromEntries(Object.keys(fixture.values || {}).map(name => [name, api.getValue(name)]))
          const points = Object.fromEntries(Object.entries(fixture.points || {}).map(([name, coordinates]) => [name,
            [api.getXcoord(name), api.getYcoord(name), ...(coordinates.length === 3 ? [api.getZcoord(name)] : [])],
          ]))
          let restoredValues = []
          if (fixture.mode === 'cas' && !error && reports.length) {
            const labels = reports.flatMap(report => report.results.flatMap(item => item.labels))
            const xml = board.captureBoard()
            board.resetBoard()
            board.restoreBoard(xml)
            restoredValues = labels.map(name => api.getValueString(name))
          }
          return { id: fixture.id, mode: fixture.mode, model, error, reports, values, points, restoredValues }
        }, { fixture, live, model })
        const final = result.reports.at(-1)
        let valid = !result.error && !!final && final.results.every(item => item.status === 'ok')
        for (const [name, expected] of Object.entries(fixture.values || {})) valid &&= Number.isFinite(result.values[name]) && Math.abs(result.values[name] - expected) < 1e-6
        for (const [name, expected] of Object.entries(fixture.points || {})) valid &&= expected.every((value, index) => Number.isFinite(result.points[name][index]) && Math.abs(result.points[name][index] - value) < 1e-6)
        if (fixture.exact) {
          const value = final?.results.find(item => fixture.exact.test(item.value))?.value
          valid &&= !!value && result.restoredValues.some(restored => restored.endsWith(value))
        }
        result.outcome = valid ? result.reports.length > 1 ? 'corrected' : 'first-pass' : 'failed'
        await mkdir('test-results', { recursive: true })
        await appendFile(`test-results/math-${live ? 'live' : 'reference'}.jsonl`, JSON.stringify(result) + '\n')
        await testInfo.attach('math-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
        if (!valid) await page.screenshot({ path: `test-results/math-${fixture.id}.png` })
        expect(valid, JSON.stringify(result)).toBe(true)
      })
    }
  })
}

test('fit and locate recover the same parabola view even from an extreme zoom', async ({ page }) => {
  test.skip(!enabled, 'Requires GeoGebra CDN')
  await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: '' } }))
  await page.addInitScript(() => {
    const commands = ['f(x)=x^2-2', 'g:y=x', 'A=Intersect(f,g,1)', 'B=Intersect(f,g,2)', 's=Segment(A,B)']
    const results = commands.map(command => ({ command, status: 'ok', labels: [command[0]], error: null }))
    localStorage.setItem('aiggb.sessions', JSON.stringify({ geometry: {
      messages: [{ role: 'user', content: '画出函数与直线' }, { role: 'assistant', content: '已标出交点。' }],
      report: { results, objects: [], hint: '', timeline: [{ turn: 1, batches: [results] }] },
    } }))
  })
  await page.goto('/try')
  const fit = page.getByRole('button', { name: '图形居中适配' })
  const locate = page.getByRole('button', { name: '定位到画板图形' })
  await expect(fit).toBeEnabled({ timeout: 60000 })
  const view = () => page.evaluate(() => JSON.parse(window.__aiggb.getApi().getViewProperties()))
  await expect.poll(async () => (await view()).width).toBeGreaterThanOrEqual(450)
  await page.evaluate(() => window.__aiggb.getApi().setCoordSystem(-5e11, 5e11, -1e11, 6e11))
  await fit.click()
  await expect.poll(async () => (await view()).invXscale).toBeLessThan(.03)
  const first = await view()
  const { xMin, yMin, width, height, invXscale, invYscale } = first
  expect(invXscale).toBeCloseTo(invYscale, 8)
  for (const [x, y] of [[-1, -1], [2, 2], [0, -2]]) {
    expect(Math.abs((x - xMin) / (width * invXscale) - .5)).toBeLessThan(.46)
    expect(Math.abs((y - yMin) / (height * invYscale) - .5)).toBeLessThan(.46)
  }
  for (const action of [locate, fit, locate, fit]) {
    await action.click()
    // Include the debounced resize triggered by locating from chat.
    await page.waitForTimeout(450)
    expect(await view()).toEqual(first)
  }
})

test('real applets survive two full trial cycles and leave a usable drawing surface', async ({ page }) => {
  test.skip(!enabled, 'Requires GeoGebra CDN')
  test.setTimeout(240000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const failures = []
  page.on('response', response => {
    if (response.status() === 404 && response.url().includes('.cache.js')) failures.push(response.url())
  })
  page.on('pageerror', error => failures.push(error.message))
  await page.goto('/try?mode=geometry')
  const ready = () => expect(page.locator('#composer-board-status')).toHaveCount(0, { timeout: 65000 })
  await expect(page.locator('.modes')).toBeVisible()
  await ready()
  // Switch while GeoGebra is still animating the algebra drawer.
  await page.evaluate(() => window.__aiggb.getApi().setPerspective('-A'))
  for (let i = 0; i < 2; i++) {
    for (const mode of ['3d', 'probability', 'scientific', 'graphing', 'cas', 'geometry']) {
      await page.locator('.modes').getByRole('button', { name: labels[mode], exact: true }).click()
      await ready()
      await expect(page.locator('#math-prompt')).toBeEnabled()
      if (!['probability', 'scientific'].includes(mode)) {
        await expect.poll(() => page.locator('.board-host canvas').evaluateAll(nodes => Math.max(...nodes.map(node => node.clientWidth)))).toBeGreaterThanOrEqual(450)
      }
    }
  }
  expect(failures).toEqual([])
})
