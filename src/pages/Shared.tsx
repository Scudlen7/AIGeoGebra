import { A, useParams } from '@solidjs/router'
import './shared.css'
import { createResource, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { fromSessionRecord, sessionTime, type CloudSession } from '../api'
import { assistantText } from '../assistant-text'
import { mountBoard, resizeBoard, restoreBoard, restoreCommands, unmountBoard } from '../board'
import { BoardLoading, Brand, ThemeButton } from '../Brand'
import { copyCodeBlock } from '../clipboard'
import { Icon } from '../Icon'
import { renderMarkdown } from '../markdown'
import { modeDefinition } from '../modes'
import { pb } from '../pb'
import { toast } from '../Toast'

function Drawing(props: { data: CloudSession }) {
  let host!: HTMLDivElement
  const session = props.data
  const [ready] = createResource(async () => {
    await Promise.resolve()
    if (!host?.isConnected) return
    const options = modeDefinition(session.mode).applet!
    await mountBoard(host, { ...options, showToolBar: false, showAlgebraInput: false })
    if (!host.isConnected) return
    const xml = session.report?.boardXml
    if (xml) {
      const doc = new DOMParser().parseFromString(xml, 'application/xml')
      if (doc.querySelector('parsererror')) throw new Error('无效画板')
      doc.querySelectorAll('javascript,ggbscript').forEach(script => script.remove())
      restoreBoard(new XMLSerializer().serializeToString(doc))
    } else if (session.report?.results) {
      const commands = session.report.results.filter(item => item.status === 'ok').map(item => item.command)
      restoreCommands(commands, session.mode, { angleUnit: session.angleUnit || 'degree', enforceAngle: false })
    }
    resizeBoard(host.clientWidth, host.clientHeight)
    return true
  })
  onMount(() => {
    const observer = new ResizeObserver(() => resizeBoard(host.clientWidth, host.clientHeight))
    observer.observe(host)
    onCleanup(() => { observer.disconnect(); unmountBoard() })
  })
  return (
    <section class="shared-frame" aria-label="只读画板">
      <div class="board-host" ref={host} />
      <Show when={ready.loading || ready.error}>
        <div class="shared-loading">
          <Show when={ready.error} fallback={<BoardLoading />}>
            <p role="alert">画板加载失败，请刷新重试</p>
          </Show>
        </div>
      </Show>
    </section>
  )
}

export function Shared() {
  const params = useParams()
  const [copied, setCopied] = createSignal(false)
  let copyTimer: number | undefined
  onCleanup(() => window.clearTimeout(copyTimer))
  const [data] = createResource(() => params.token, async token => {
    const record = await pb.send('/api/share/' + encodeURIComponent(token), { method: 'GET', cache: 'no-store' })
    return { session: fromSessionRecord(record), updated: String(record.updated || '') }
  })

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
      toast('已复制分享链接', 'success')
      window.clearTimeout(copyTimer)
      copyTimer = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast('请复制浏览器地址栏中的链接', 'info')
    }
  }

  return (
    <div class="shared-shell">
      <header class="topbar site-topbar shared-topbar">
        <Brand />
        <div class="topbar-gap" />
        <ThemeButton />
        <Show when={!data.error && data()}>
          <button type="button" aria-label={copied() ? '已复制' : '复制链接'} class="btn ghost" onClick={() => void copyUrl()}>
            <Icon name={copied() ? 'check' : 'copy'} /><span>{copied() ? '已复制' : '复制链接'}</span>
          </button>
        </Show>
        <Show when={!data.error && data()?.session} fallback={<A class="btn" href="/try">开始试用 <Icon name="arrow-right" /></A>}>
          {session => <A class="btn" href={`/try?mode=${session().mode}`}>
            {modeDefinition(session().mode).submitLabel === '计算' ? '我也要算' : '我也要画'} <Icon name="arrow-right" />
          </A>}
        </Show>
      </header>
      <main class="page shared-page" id="main-content">
        <Show when={!data.error} fallback={
          <div class="empty-panel shared-error">
            <Icon name="alert" />
            <h1>分享链接不可用</h1>
            <p role="alert">该分享链接不存在、已撤销或暂时无法访问。</p>
            <A class="btn" href="/">返回首页</A>
          </div>
        }>
          <Show when={data()} keyed fallback={
            <div class="shared-loading-page" role="status">
              <div class="skeleton" /><div class="skeleton short" />
              <p>正在读取分享内容…</p>
            </div>
          }>{({ session, updated }) => (
            <>
              <header class="shared-head">
                <div class="shared-mode" data-mode={session.mode}>
                  <Icon name={modeDefinition(session.mode).icon} />{modeDefinition(session.mode).fullLabel}
                  <span class="share-badge active">公开只读</span>
                </div>
                <h1 class="page-title">{session.name || '未命名分享'}</h1>
                <Show when={updated}><p class="meta">最近更新：{sessionTime(updated)}</p></Show>
              </header>
              <Drawing data={session} />
              <section class="shared-messages" aria-label="对话记录" onClick={copyCodeBlock}>
                <For each={session.messages}>{item => (
                  <article class={item.role}>
                    <strong>{item.role === 'user' ? '题目' : '数学助手'}</strong>
                    <Show when={item.interruption}><small> 回答已中断，解答不完整</small></Show>
                    <Show when={item.role === 'assistant'} fallback={<p>{item.content}</p>}>
                      <div class="md" innerHTML={renderMarkdown(assistantText(item.content))} />
                    </Show>
                  </article>
                )}</For>
              </section>
            </>
          )}</Show>
        </Show>
      </main>
    </div>
  )
}
