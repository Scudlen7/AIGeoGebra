import { A, useParams } from '@solidjs/router'
import { createResource, For, onCleanup, onMount, Show } from 'solid-js'
import { fromSessionRecord, type CloudSession } from '../api'
import { mountBoard, resizeBoard, restoreBoard, restoreCommands, unmountBoard } from '../board'
import { renderMarkdown } from '../markdown'
import { modeDefinition } from '../modes'
import { pb } from '../pb'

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
  return <section class="shared-frame" aria-label="只读画板">
    <div class="board-host" ref={host} />
    <Show when={ready.loading || ready.error}><p>{ready.error ? '画板加载失败，请刷新重试' : '正在加载画板…'}</p></Show>
  </section>
}

export function Shared() {
  const params = useParams()
  const [data] = createResource(() => params.token, async token => {
    const record = await pb.send('/api/share/' + encodeURIComponent(token), { method: 'GET', cache: 'no-store' })
    return fromSessionRecord(record)
  })
  return <main class="page shared-page" id="main-content">
    <A href="/">AI GeoGebra</A> · 公开只读
    <Show when={!data.error} fallback={<p role="alert">分享链接不存在、已撤销或暂时无法访问。</p>}>
      <Show when={data()} keyed fallback={<p>正在读取分享…</p>}>{session => <>
        <h1>{session.name}</h1>
        <Drawing data={session} />
        <For each={session.messages}>{item => <article>
          <strong>{item.role === 'user' ? '题目' : '数学助手'}</strong>
          <Show when={item.role === 'assistant'} fallback={<p>{item.content}</p>}>
            <div class="md" innerHTML={renderMarkdown(item.content)} />
          </Show>
        </article>}</For>
      </>}</Show>
    </Show>
  </main>
}
