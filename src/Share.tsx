import { createSignal, Show } from 'solid-js'
import { pb } from './pb'
import { readableError } from './api'

export function Share(props: { id: string; close: () => void }) {
  let dialog!: HTMLDialogElement
  let toggle!: HTMLInputElement
  const [token, setToken] = createSignal('')
  const [busy, setBusy] = createSignal(true)
  const [notice, setNotice] = createSignal('')
  const [code, setCode] = createSignal('')
  const url = () => location.origin + '/share/' + token()

  async function update(enabled?: boolean) {
    setBusy(true)
    setNotice('')
    try {
      const id = props.id
      if (enabled === undefined) {
        const record = await pb.collection('sessions').getOne(id, { fields: 'shareToken,shareEnabled' })
        setToken(record.shareEnabled ? record.shareToken : '')
      } else {
        const result = await pb.send('/api/sessions/' + id + '/share', { method: 'POST', body: { enabled } })
        setToken(result.token)
      }
      setCode('')
      if (token()) {
        const { default: qr } = await import('qrcode-generator')
        const image = qr(0, 'M')
        image.addData(url())
        image.make()
        setCode(image.createDataURL(4))
      }
    } catch (error) {
      setNotice(readableError(error, '分享设置失败，请重试'))
    } finally { toggle.checked = !!token(); setBusy(false) }
  }

  queueMicrotask(() => { if (dialog.isConnected) { dialog.showModal(); void update() } })
  return <dialog ref={dialog} class="dashboard-dialog share-dialog" aria-label="公开只读分享" onClose={props.close}>
    <h2>公开只读分享</h2>
    <p>任何持有链接的人可查看对话与画板并拖动滑块，无法修改你的原会话。后续更新也会公开，请先移除个人信息。</p>
    <label><input ref={toggle} type="checkbox" disabled={busy()} onChange={event => void update(event.currentTarget.checked)} /> 开启公开只读链接</label>
    <Show when={token()}>
      <input aria-label="分享链接" readonly value={url()} onFocus={event => event.currentTarget.select()} />
      <Show when={code()}><img src={code()} alt="扫码查看只读会话" /></Show>
      <button class="btn" disabled={busy()} onClick={async () => {
        try { await navigator.clipboard.writeText(url()); setNotice('链接已复制') }
        catch { setNotice('请选中上方链接复制') }
      }}>复制链接</button>
      <button class="btn ghost" disabled={busy()} onClick={() => void update(true)}>重置链接并使旧链接失效</button>
    </Show>
    <p role="status">{notice()}</p>
    <button class="btn ghost" onClick={() => dialog.close()}>关闭</button>
  </dialog>
}
