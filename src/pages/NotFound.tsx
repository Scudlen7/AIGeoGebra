import { A } from '@solidjs/router'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'

export function NotFound() {
  return (
    <div class="subpage">
      <AccountBar />
      <main id="main-content" class="page empty-panel">
        <p class="meta">404</p>
        <h1>找不到页面</h1>
        <p>可以从首页重新开始探索。</p>
        <A class="btn" href="/">返回首页<Icon name="arrow-right" /></A>
      </main>
    </div>
  )
}
