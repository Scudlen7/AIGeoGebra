import { createSignal, onCleanup, Show } from 'solid-js'
import './share.css'
import { Icon } from './Icon'
import { pb } from './pb'
import { readableError } from './api'

export function Share(props: { id: string; close: () => void }) {
  let dialog!: HTMLDialogElement
  let toggle!: HTMLInputElement
  let copyTimer: number | undefined
  onCleanup(() => window.clearTimeout(copyTimer))

  const [token, setToken] = createSignal('')
  const [loaded, setLoaded] = createSignal(false)
  const [busy, setBusy] = createSignal(true)
  const [notice, setNotice] = createSignal('')
  const [failed, setFailed] = createSignal(false)
  const [copied, setCopied] = createSignal(false)
  const [confirmReset, setConfirmReset] = createSignal(false)
  const [code, setCode] = createSignal('')
  const url = () => location.origin + '/share/' + token()

  async function copyLink(autoMessage?: string) {
    try {
      await navigator.clipboard.writeText(url())
      setCopied(true)
      setFailed(false)
      setNotice(autoMessage || '分享链接已复制到剪贴板')
      window.clearTimeout(copyTimer)
      copyTimer = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setFailed(false)
      setNotice(autoMessage ? '链接已生成，请手动选中上方链接复制' : '请选中上方链接复制')
    }
  }

  function downloadQr() {
    const src = code()
    if (!src) return
    const link = document.createElement('a')
    link.href = src
    link.download = `ai-geogebra-share-${props.id}.png`
    link.click()
  }

  async function update(enabled?: boolean, resetting = false) {
    setBusy(true)
    setNotice('')
    setFailed(false)
    setConfirmReset(false)
    try {
      const id = props.id
      if (enabled === undefined) {
        const record = await pb.collection('sessions').getOne(id, { fields: 'shareToken,shareEnabled' })
        setToken(record.shareEnabled ? record.shareToken : '')
      } else {
        const result = await pb.send('/api/sessions/' + id + '/share', { method: 'POST', body: { enabled } })
        setToken(result.token || '')
      }
      setCode('')
      if (token()) {
        const { default: qr } = await import('qrcode-generator')
        const image = qr(0, 'M')
        image.addData(url())
        image.make()
        setCode(image.createDataURL(6, 12))
        if (enabled === true) {
          await copyLink(resetting ? '链接已重置并自动复制，旧链接已失效' : '公开链接已开启并自动复制')
        }
      } else if (enabled === false) {
        setNotice('已关闭公开只读链接')
      }
    } catch (error) {
      setFailed(true)
      setNotice(readableError(error, '分享设置失败，请重试'))
    } finally {
      toggle.checked = !!token()
      setLoaded(true)
      setBusy(false)
    }
  }

  queueMicrotask(() => { if (dialog.isConnected) { dialog.showModal(); void update() } })
  return (
    <dialog
      ref={dialog}
      class="dashboard-dialog share-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
      onClose={props.close}
      onClick={event => { if (event.target === dialog) dialog.close() }}
    >
      <header class="share-head">
        <div class="share-head-title">
          <h2 id="share-dialog-title">公开只读分享</h2>
          <span class="share-badge" classList={{ active: Boolean(token()) }}>
            {busy() && !loaded() ? '读取中…' : token() ? '公开只读中' : '未公开'}
          </span>
        </div>
        <button type="button" autofocus class="icon-btn share-close" aria-label="关闭" onClick={() => dialog.close()}>
          <Icon name="x" />
        </button>
      </header>

      <p class="share-desc">持有链接即可查看对话与画板并拖动滑块，无法修改你的原会话。</p>

      <label class="share-switch" for="share-public-toggle">
        <span class="share-switch-copy">
          <strong>开启公开只读链接</strong>
          <small>{token() ? '后续会话更新会自动同步，可随时关闭' : '开启后立即生成链接与二维码并自动复制'}</small>
        </span>
        <input
          id="share-public-toggle"
          ref={toggle}
          class="share-switch-input"
          type="checkbox"
          role="switch"
          aria-label="开启公开只读链接"
          disabled={busy()}
          onChange={event => void update(event.currentTarget.checked)}
        />
      </label>

      <Show when={token()}>
        <div class="share-link-card">
          <input
            aria-label="分享链接"
            class="share-link-input"
            readonly
            value={url()}
            onFocus={event => event.currentTarget.select()}
          />
          <div class="share-link-actions">
            <button type="button" class="btn" disabled={busy()} onClick={() => void copyLink()}>
              {copied() ? '已复制' : '复制链接'}
            </button>
            <a class="btn ghost" href={url()} target="_blank" rel="noopener noreferrer">新标签预览</a>
          </div>
        </div>

        <Show when={code()}>
          <div class="share-qr-card">
            <div class="share-qr-frame">
              <img src={code()} alt="扫码查看只读会话" />
            </div>
            <div class="share-qr-info">
              <strong>手机扫码查看</strong>
              <small>适合课堂投屏或插入教学讲义</small>
              <button type="button" class="btn ghost share-qr-download" onClick={downloadQr}>下载二维码 PNG</button>
            </div>
          </div>
        </Show>

        <footer class="share-footer">
          <Show when={confirmReset()} fallback={
            <>
              <small class="share-warn">公开前请先移除个人隐私信息</small>
              <button type="button" class="btn ghost share-reset" disabled={busy()} onClick={() => setConfirmReset(true)}>
                重置链接
              </button>
            </>
          }>
            <div class="share-confirm">
              <small>旧链接将立即失效，确认重置？</small>
              <div class="share-confirm-actions">
                <button type="button" class="btn ghost" onClick={() => setConfirmReset(false)}>取消</button>
                <button type="button" class="btn danger" disabled={busy()} onClick={() => void update(true, true)}>
                  确认重置
                </button>
              </div>
            </div>
          </Show>
        </footer>
      </Show>

      <Show when={!token() && loaded()}>
        <small class="share-warn">后续更新也会同步公开，分享前请先移除个人信息。</small>
      </Show>

      <Show when={notice()}>
        <p class="share-notice" classList={{ failed: failed() }} role="status">{notice()}</p>
      </Show>
    </dialog>
  )
}
