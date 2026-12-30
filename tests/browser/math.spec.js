import { test, expect } from '@playwright/test'
import { mkdir, appendFile } from 'node:fs/promises'
import { openCalculator, runCase } from '../eval/run-case.mjs'
import { mathCases } from '../math-cases.mjs'

const live = process.env.LIVE_LLM === '1'
const enabled = live || process.env.LIVE_GEOGEBRA === '1'
const labels = { geometry: '几何', '3d': '3D', probability: '概率', scientific: '计算器', graphing: '绘图', cas: 'CAS' }

for (const mode of Object.keys(labels)) {
  test.describe(`${mode} real GeoGebra acceptance`, () => {
    test.skip(!enabled, 'Opt in with LIVE_GEOGEBRA=1 or LIVE_LLM=1; live LLM calls use the configured local model.')
    let page, context, model
    test.beforeAll(async ({ browser }) => {
      test.setTimeout(mode === 'cas' ? 10 * 60_000 : 180000)
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      page = await context.newPage()
      await openCalculator(page, mode)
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
    if (mode === '3d') {
      test('3D fit includes inline path vertices, translated vectors and unmarked quadrics', async () => {
        for (const [command, center] of [
          ['p=Polyline((1,2,3),(1,20,4),(2,2,3))', [1.5, 11, 3.5]],
          ['v=Vector((5,2,1),(6,3,5))', [5.5, 2.5, 3]],
          ['q:z=(x-10)^2+(y+4)^2+20', [10, -4, 20]],
          ['q:z=x^2+y^2', [0, 0, 0]],
          ['q:z=(x-3)^2+(y+5)^2', [3, -5, 0]],
          ['q:z=3*x^2-2*y^2+100', [0, 0, 100]],
          ['q:z=(x-14)^2+12', [14, 0, 12]],
          ['f(x,y)=(x-10)^2+4', [10, 0, 6]],
          ['c=Cone((12,6,1),(12,6,8),2)', [12, 6, 4.5]],
          ['f(x,y)=sin(x)*cos(y)', [0, 0, 0]],
        ]) {
          await page.evaluate(async command => {
            const board = await import('/src/board.ts')
            board.resetBoard()
            if (!board.getApi().evalCommand(command)) throw Error(command)
            board.fitBoard()
          }, command)
          await expect.poll(() => page.evaluate(() => {
            const xml = new DOMParser().parseFromString(window.__aiggb.getApi().getXML(), 'text/xml')
            const coords = xml.querySelector('euclidianView3D coordSystem')
            return ['xZero', 'yZero', 'zZero'].map(key => -Number(coords.getAttribute(key)) || 0)
          }), { message: command }).toEqual(center)
        }
      })

      test('clearing the 3D board removes rendered objects from the next PNG', async () => {
        const magentaPixels = () => page.evaluate(async () => {
          const board = await import('/src/board.ts')
          const image = new Image()
          image.src = board.exportPng(1)
          await image.decode()
          const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
          ctx.drawImage(image, 0, 0)
          const { data } = ctx.getImageData(0, 0, image.width, image.height)
          let count = 0
          for (let i = 0; i < data.length; i += 4) {
            if (Math.min(data[i], data[i + 2]) > data[i + 1] + 30) count++
          }
          return count
        })
        await page.evaluate(() => window.__aiggb.executeCommands([
          'O=(0,0,1)', 'q=Sphere(O,2)', 'SetColor(q,"#FF00FF")', 'SetFilling(q,1)',
        ], '3d'))
        await expect.poll(magentaPixels).toBeGreaterThan(1000)
        await page.evaluate(async () => (await import('/src/board.ts')).resetBoard())
        await expect.poll(magentaPixels).toBeLessThan(100)
        expect(await page.evaluate(() => window.__aiggb.listObjects())).toEqual([])
        const toolbar = page.locator('.board-host .toolbar').first()
        await expect(toolbar).toBeVisible()
        await expect.poll(() => toolbar.evaluate(node =>
          node.closest('.landscape') ? node.clientWidth : node.clientHeight
        )).toBeLessThan(100)
      })
    }
    if (mode === 'graphing') {
      test('fit keeps translated conics, distant vertices and both sides of a pole visible', async () => {
        for (const [command, points] of [
          ['c:(x-20)^2+(y-12)^2=81', [[11,12], [29,12], [20,3], [20,21]]],
          ['q:(x-33)^2/16+(y-20)^2/4=1', [[29,20], [37,20], [33,18], [33,22]]],
          ['h:(x-5)^2-(y+1)^2=9', [[2,-1], [8,-1]]],
          ['p:(y-4)^2=4(x-25)', [[25,4]]],
          ['f(x)=(x-100)^2+20', [[100,20]]],
          ['f(x)=1/(x-0.00001)', [[-1,-1], [1,1]]],
          ['f(x)=1/(x-0.001)', [[-1,-1], [1,1]]],
          ['f(x)=(x-6)^2-35', [[6,-35]]],
          ['f(x)=sqrt(x-100)', [[100,0], [101,1]]],
          ['v=Vector((30,70),(31,74))', [[30,70], [31,74]]],
          ['c=Curve(t,t^2,t,-4,4)', [[-4,16], [0,0], [4,16]]],
          ['r:x^2+y^2<16', [[-4,0], [4,0]]],
          ['r:(x-33)^2+(y-12)^2<81', [[24,12], [42,12], [33,3], [33,21]]],
          ['r:(x-20)^2-(y-10)^2>9', [[17,10], [23,10]]],
          ['r:x*y>4', [[-2,-2], [2,2]]],
          ['r:y^2=x^3', [[0,0], [1,1]]],
        ]) {
          const view = await page.evaluate(async command => {
            const board = await import('/src/board.ts')
            board.resetBoard()
            if (!board.getApi().evalCommand(command)) throw Error(command)
            board.getApi().setCoordSystem(-5e11, 5e11, -1e11, 6e11)
            board.fitBoard()
            const first = board.getBoardView()
            board.getApi().setCoordSystem(-0.01, 0.01, -0.01, 0.01)
            board.fitBoard()
            return [first, board.getBoardView(), board.listObjects().length]
          }, command)
          const [{ xMin, xMax, yMin, yMax }] = view
          for (const [key, value] of Object.entries(view[0])) expect(view[1][key], command).toBeCloseTo(value, 7)
          expect(view[2], command).toBe(1)
          expect(yMax - yMin, command).toBeLessThan(40)
          for (const [x, y] of points) {
            expect(x > xMin && x < xMax && y > yMin && y < yMax, command).toBe(true)
          }
        }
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
        const result = await runCase(page, fixture, live ? 'full' : 'reference', live ? model : null, true)
        await mkdir('test-results', { recursive: true })
        await appendFile(`test-results/math-${live ? 'live' : 'reference'}.jsonl`, JSON.stringify(result) + '\n')
        await testInfo.attach('math-result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' })
        if (result.failures.length) await page.screenshot({ path: `test-results/math-${fixture.id}.png` })
        expect(result.failures, JSON.stringify(result)).toEqual([])
      })
    }
  })
}

async function openDrawing(page, mode, commands) {
  test.setTimeout(150000)
  await page.route('**/api/config', route => route.fulfill({ json: { pbUrl: '' } }))
  await page.addInitScript(({ mode, commands }) => {
    const results = commands.map(command => ({ command, status: 'ok', labels: [command[0]], error: null }))
    localStorage.setItem('aiggb.sessions', JSON.stringify({ [mode]: {
      messages: [{ role: 'user', content: '作图' }, { role: 'assistant', content: '作图完成。' }],
      report: { results, objects: [], hint: '', timeline: [{ turn: 1, batches: [results] }] },
    } }))
  }, { mode, commands })
  await page.goto('/try?mode=' + mode)
  const fit = page.getByRole('button', { name: '图形居中适配' })
  const locate = page.getByRole('button', { name: '定位到画板图形' })
  await expect(fit).toBeEnabled({ timeout: 120000 })
  return { fit, locate }
}

test('3D fit and locate recover a gradient descent bowl and preserve its rotation', async ({ page }) => {
  test.skip(!enabled, 'Requires GeoGebra CDN')
  const { fit, locate } = await openDrawing(page, '3d', [
    'f(x,y)=0.35x^2+0.9y^2', 'P=(-2.6,1.5,f(-2.6,1.5))',
    'Q=(0.72*x(P),0.28*y(P),f(0.72*x(P),0.28*y(P)))',
    'R=(0.72*x(Q),0.28*y(Q),f(0.72*x(Q),0.28*y(Q)))', 'O=(0,0,0)', 'path=Polyline(P,Q,R)',
  ])
  const view = () => page.evaluate(() => {
    const xml = new DOMParser().parseFromString(window.__aiggb.getApi().getXML(), 'text/xml')
    const coords = xml.querySelector('euclidianView3D coordSystem')
    return Object.fromEntries([...coords.attributes].map(a => [a.name, Number(a.value)]))
  })
  await page.evaluate(async () => {
    const board = await import('/src/board.ts')
    const xml = new DOMParser().parseFromString(board.captureBoard(), 'text/xml')
    const coords = xml.querySelector('euclidianView3D coordSystem')
    coords.setAttribute('scale', '1E-12')
    coords.setAttribute('zZero', '-5E13')
    coords.setAttribute('zAngle', '-35')
    board.restoreBoard(new XMLSerializer().serializeToString(xml))
  })
  const canvas = page.locator('.board-host .EuclidianPanel canvas').first()
  await expect.poll(() => canvas.evaluate(node => node.clientWidth)).toBeGreaterThan(450)
  await expect.poll(async () => (await view()).scale).toBeGreaterThan(30)
  await page.waitForTimeout(500)
  const first = await view()
  expect(first.zZero).toBeCloseTo(-4.391 / 2)
  expect(first.zAngle).toBeCloseTo(-35)
  for (const action of [fit, locate, fit, locate]) {
    await action.click()
    // Wait for the resize debounce and GeoGebra's 3D camera animation.
    await page.waitForTimeout(650)
    const current = await view()
    for (const key of Object.keys(first)) expect(current[key]).toBeCloseTo(first[key], 8)
  }
  expect(await page.evaluate(() => window.__aiggb.getApi().getAllObjectNames())).toEqual(['f', 'P', 'Q', 'R', 'O', 'path'])
})

test('fit and locate recover the same parabola view even from an extreme zoom', async ({ page }) => {
  test.skip(!enabled, 'Requires GeoGebra CDN')
  const { fit, locate } = await openDrawing(page, 'geometry', [
    'f(x)=x^2-2', 'g:y=x', 'A=Intersect(f,g,1)', 'B=Intersect(f,g,2)', 's=Segment(A,B)',
  ])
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
  test.setTimeout(11 * 60_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  const failures = []
  page.on('response', response => {
    if (response.status() === 404 && response.url().includes('.cache.js')) failures.push(response.url())
  })
  page.on('pageerror', error => failures.push(error.message))
  await page.goto('/try?mode=geometry')
  const ready = async mode => {
    const status = page.locator('#composer-board-status')
    await expect(status.and(page.getByRole('status'))).toHaveCount(0, { timeout: mode === 'cas' ? 8 * 60_000 : 120000 })
    await expect(status).toHaveCount(0)
  }
  await expect(page.locator('.modes')).toBeVisible()
  await ready()
  // Switch while GeoGebra is still animating the algebra drawer.
  await page.evaluate(() => window.__aiggb.getApi().setPerspective('-A'))
  for (let i = 0; i < 2; i++) {
    for (const mode of ['3d', 'probability', 'scientific', 'graphing', 'cas', 'geometry']) {
      await page.locator('.modes').getByRole('button', { name: labels[mode], exact: true }).click()
      await ready(mode)
      await expect(page.locator('#math-prompt')).toBeEnabled()
      if (!['probability', 'scientific'].includes(mode)) {
        await expect.poll(() => page.locator('.board-host canvas').evaluateAll(nodes => Math.max(...nodes.map(node => node.clientWidth)))).toBeGreaterThanOrEqual(450)
      }
    }
  }
  expect(failures).toEqual([])
})
