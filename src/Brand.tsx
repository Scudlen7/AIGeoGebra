import { A } from '@solidjs/router'
import { createSignal } from 'solid-js'
import { Icon } from './Icon'

const [dark, setDark] = createSignal(false)
export { dark }

function showTheme(value: boolean) {
  setDark(value)
  document.documentElement.dataset.theme = value ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value ? '#101622' : '#fafbf9')
}

export function initTheme() {
  try { showTheme(localStorage.getItem('aiggb.theme') === 'dark') } catch { /* The default theme works without storage. */ }
}

export function toggleTheme() {
  showTheme(!dark())
  try { localStorage.setItem('aiggb.theme', dark() ? 'dark' : 'light') } catch { /* Keep the choice in memory. */ }
}

export function ThemeButton() {
  const label = () => dark() ? '切换浅色' : '切换深色'
  return <button class="icon-btn theme-btn" type="button" aria-label={label()} title={label()} onClick={toggleTheme}>
    <Icon name={dark() ? 'sun' : 'moon'} />
  </button>
}

export function Brand(props: { onClick?: () => void }) {
  return <A class="brand" href="/" aria-label="AI GeoGebra 首页" onClick={props.onClick}>
    <img src="/design/orbit.svg" width="40" height="40" alt="" /><span>AI GeoGebra</span>
  </A>
}

export function BoardLoading() {
  return <div class="board-loading" role="status">
    <img src="/design/orbit.svg" width="48" height="48" alt="" />
    <strong>正在加载画板…</strong>
    <span>首次加载需从 GeoGebra 下载组件</span>
    <div class="skeleton" />
  </div>
}

export function SiteFooter() {
  return <footer class="site-footer">
    <Brand />
    <A href="/help">帮助与示例</A><A href="/privacy">隐私政策</A><A href="/terms">用户协议</A>
    <a href="https://github.com/Scudlen7/AIGeoGebra" target="_blank" rel="noopener noreferrer"><Icon name="github" /> GitHub</a>
  </footer>
}
