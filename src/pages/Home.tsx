import { A, Navigate, useNavigate, useSearchParams } from '@solidjs/router'
import { batch, createMemo, createSignal, For, lazy, onCleanup, onMount, Show, Suspense } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { toast } from '../Toast'
import { draftWorkspacePath, workspacePath } from '../api'
import { isCalculatorMode, modeDefinition, modeList } from '../modes'
import { loggedIn } from '../pb'
import type { CalculatorMode } from '../types'
import { examples, HomePlot, PreviewArt, type Example } from './HomePlot'
import './home.css'

const CircleLesson = lazy(() => import('./CircleLesson').then(({ CircleLesson }) => ({ default: CircleLesson })))

const tools = {
  geometry: '过圆外一点作两条切线',
  '3d': '画三棱锥，标出棱长',
  probability: '十次抛硬币，恰好六次正面',
  scientific: '求 5 的阶乘与根号 2 的和',
  graphing: '正弦和余弦在哪里相交？',
  cas: '解方程 x² − 5x + 6 = 0',
}

function Landing() {
  const navigate = useNavigate()
  const [dark, setDark] = createSignal(document.documentElement.dataset.theme === 'dark')
  const [example, setExample] = createSignal<Example>(examples[0])
  const [value, setValue] = createSignal<number>(examples[0].initial)
  const [mode, setMode] = createSignal<CalculatorMode>(examples[0].mode)
  const [draft, setDraft] = createSignal<string>()
  const [previous, setPrevious] = createSignal<{ mode: CalculatorMode; text: string }>()
  const [playing, setPlaying] = createSignal(false)
  const [lesson, setLesson] = createSignal(false)
  const prompt = createMemo(() => draft() ?? (mode() === example().mode
    ? example().prompt(value())
    : modeDefinition(mode()).examples[0]))
  let question!: HTMLTextAreaElement
  let slider!: HTMLInputElement
  let trigger: HTMLButtonElement | undefined
  let frame = 0

  function stop() {
    cancelAnimationFrame(frame)
    setPlaying(false)
  }

  onMount(() => {
    document.addEventListener('visibilitychange', stop)
    onCleanup(() => {
      stop()
      document.removeEventListener('visibilitychange', stop)
    })
  })

  function adjust(next: number) {
    const { min, max, step } = example()
    const precision = 1 / step
    setValue(Math.max(min, Math.min(max, Math.round(next * precision) / precision)))
  }

  function play() {
    if (playing()) return stop()
    const { min, max } = example()
    const from = value() === max || value() === example().initial ? min : value()
    const start = performance.now()
    let last = 0
    setPlaying(true)
    function tick(now: number) {
      if (now - last >= 32) {
        adjust(from + (now - start) / 8000 * (max - min))
        last = now
      }
      if (value() === max) stop()
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function changeMode(id: CalculatorMode) {
    stop()
    const item = examples.find(item => item.mode === id)
    batch(() => {
      setMode(id)
      if (item) {
        setExample(item)
        setValue(item.initial)
      }
    })
  }

  function select(item: Example) {
    const text = draft()
    if (text?.trim()) setPrevious({ mode: mode(), text })
    changeMode(item.mode)
    setDraft(undefined)
    slider.focus({ preventScroll: true })
    document.getElementById('main-content')?.scrollIntoView({ block: 'start' })
  }

  function launch(id = mode(), text = prompt(), login = false) {
    stop()
    const path = loggedIn() || login ? draftWorkspacePath(id) : '/try?mode=' + id
    try {
      sessionStorage.setItem('aiggb.landing-draft', JSON.stringify({ path, mode: id, prompt: text, createdAt: Date.now() }))
    } catch {
      const message = '无法保存题目，请允许浏览器使用会话存储后重试。'
      if (!lesson()) toast(message, 'error')
      return message
    }
    navigate(login && !loggedIn() ? '/login?redirect=' + encodeURIComponent(path) : path)
  }

  return <div class="landing">
    <AccountBar home onThemeChange={setDark} />
    <main id="main-content" tabIndex={-1}>
      <div class="home-opening">
        <div class="home-intro">
          <h1 aria-label="把数学题画出来">把数学题<br /><strong>画出来<i /></strong></h1>
          <p>用中文描述问题，AI 在 GeoGebra 里作图。<br />拖动图形，看看条件改变时会发生什么。</p>
        </div>
        <form class="home-ask" onSubmit={e => { e.preventDefault(); launch() }}>
          <div class="home-entry">
            <textarea id="landing-question" ref={question} aria-label="输入或修改题目" rows="2"
              value={prompt()} placeholder={modeDefinition(mode()).placeholder} onFocus={stop}
              onInput={e => setDraft(e.currentTarget.value)}
              onKeyDown={e => {
                if (e.key !== 'Enter' || e.isComposing || e.shiftKey) return
                e.preventDefault()
                launch()
              }} />
            <Show when={prompt()}>
              <button type="button" aria-label="清空题目" title="清空题目" class="home-clear"
                onClick={() => { setDraft(''); question.focus() }}><Icon name="x" /></button>
            </Show>
            <div class="home-actions">
              <label class="home-picker">
                <Icon name={modeDefinition(mode()).icon} />
                {modeDefinition(mode()).fullLabel}
                <Icon name="caret-down" />
                <select id="landing-mode" aria-label="选择数学模块" value={mode()} onChange={e => {
                  const id = e.currentTarget.value
                  if (isCalculatorMode(id)) changeMode(id)
                }}>
                  <For each={modeList}>{item => <option value={item.id}>{item.fullLabel}</option>}</For>
                </select>
              </label>
              <button class="home-go" type="submit">带到画板 <Icon name="arrow-right" /></button>
            </div>
          </div>
          <div class="home-note">
            <Show when={!loggedIn()} fallback={<span>题目可编辑，进入画板后确认发送</span>}>
              <span>无需登录，确认后发送</span>
              <button type="button" onClick={() => launch(mode(), prompt(), true)}>登录并探索</button>
            </Show>
            <Show when={!draft() && previous()} fallback={
              <button type="button" onClick={() => { question.focus(); question.select() }}>自己出题</button>
            }>{saved =>
              <button type="button" onClick={() => {
                const { mode, text } = saved()
                changeMode(mode)
                setDraft(text)
                setPrevious(undefined)
                question.focus()
              }}>恢复我的题目</button>
            }</Show>
          </div>
        </form>

        <figure id="example" aria-label={example().title}>
          <Show when={mode() !== example().mode}>
            <div class="home-caption">互动例题 · {example().title}</div>
          </Show>
          <HomePlot example={example()} value={value()} dark={dark()} onDrag={n => { stop(); adjust(n) }} />
          <figcaption>
            <div class="home-measure">
              <button type="button" class="home-play" aria-label={playing() ? '暂停演示' : '播放演示'} title={playing() ? '暂停演示' : '播放演示'} onClick={play}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                  <path d={playing() ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 3L21 12 6 21Z'} />
                </svg>
              </button>
              <label for="home-value">{example().label}</label>
              <input id="home-value" type="range" ref={slider} min={example().min} max={example().max} step={example().step}
                value={value()} aria-valuetext={example().format(value()) + '。' + example().describe(value())}
                style={{ '--progress': (value() - example().min) / (example().max - example().min) * 100 + '%' }}
                onInput={e => { stop(); setValue(e.currentTarget.valueAsNumber) }} />
              <span>{example().format(value())}</span>
              <button type="button" aria-label="复位" title="复位" class="home-reset" onClick={() => { stop(); setValue(example().initial) }}>
                <Icon name="refresh" />
              </button>
            </div>
            <Show when={example().mode === 'geometry'}>
              <button type="button" class="home-lesson" ref={trigger} aria-haspopup="dialog" onClick={() => { stop(); setLesson(true) }}>
                <Icon name="expand" />课堂演示
              </button>
            </Show>
          </figcaption>
        </figure>
      </div>

      <section id="examples" aria-labelledby="examples-title">
        <div class="home-line">
          <h2 id="examples-title">换道题试试</h2>
          <A href="/help">全部示例 <Icon name="arrow-right" /></A>
        </div>
        <div class="home-gallery">
          <For each={examples}>{item =>
            <button type="button" aria-pressed={mode() === item.mode} onClick={() => select(item)}>
              <PreviewArt mode={item.mode} />
              <span><small>{modeDefinition(item.mode).fullLabel}{item.mode === 'geometry' ? ' · 可演示' : ''}</small>{item.title}</span>
            </button>
          }</For>
        </div>
      </section>
      <section id="modules" aria-labelledby="tools-title">
        <div>
          <h2 id="tools-title">从一道题开始，<br />试试不同的解法。</h2>
          <p>选一个数学工具，把例题带到画板。<br />你也可以在画板里上传截图或 PDF。</p>
        </div>
        <div>
          <For each={modeList}>{item =>
            <button type="button" class="home-tool" onClick={() => launch(item.id, tools[item.id])}>
              <Icon name={item.icon} /><strong>{item.fullLabel}</strong><small>{tools[item.id]}</small><Icon name="arrow-right" />
            </button>
          }</For>
        </div>
      </section>
      <section class="home-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">开始之前</h2>
        <div>
          <details><summary>需要注册才能试吗？</summary>游客可以直接试用，记录保存在当前浏览器。登录后发送消息，就能把新会话保存到云端。</details>
          <details><summary>画板会自动发送题目吗？</summary>不会。进入画板后，题目会出现在输入框里，你可以先修改再发送。实际作图需要画板和模型服务可用。</details>
          <details><summary>怎么把探索过程带到课堂？</summary>在工作区导出图片或 PDF 讲义。登录后还可以把已保存的会话通过只读链接或二维码分享给学生。</details>
        </div>
      </section>
    </main>
    <footer class="home-footer">
      <A class="brand" href="/"><img src="/design/orbit.svg" width="30" height="30" alt="" />AI GeoGebra</A>
      <A href="/help">帮助与示例</A><A href="/privacy">隐私政策</A><A href="/terms">用户协议</A>
      <a href="https://github.com/Scudlen7/AIGeoGebra" target="_blank" rel="noopener noreferrer"><Icon name="github" /> GitHub</a>
    </footer>
    <Show when={lesson()}>
      <Suspense fallback={<p role="status">正在准备课堂演示…</p>}>
        <CircleLesson angle={value()} onAngle={setValue} onClose={() => { setLesson(false); trigger?.focus() }}
          onLaunch={text => launch('geometry', text)} />
      </Suspense>
    </Show>
  </div>
}

export function Home() {
  const [params] = useSearchParams()
  return (
    <Show when={typeof params.session === 'string' && params.session} keyed fallback={<Landing />}>
      {(id) => <Navigate href={workspacePath(id)} />}
    </Show>
  )
}
