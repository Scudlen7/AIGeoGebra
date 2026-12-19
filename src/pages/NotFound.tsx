import { A } from '@solidjs/router'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { loggedIn } from '../pb'

export function NotFound() {
  return (
    <div class="subpage">
      <AccountBar />
      <main id="main-content" class="page empty-panel notfound-panel">
        <span class="notfound-mark" aria-hidden="true">404</span>
        <h1>找不到这个页面</h1>
        <p>链接可能已变更或被移除，你可以从下面快速回到探索流程。</p>
        <div class="notfound-actions">
          <A class="btn" href="/">返回首页 <Icon name="arrow-right" /></A>
          <A class="btn ghost" href={loggedIn() ? '/dashboard' : '/try'}>{loggedIn() ? '前往工作台' : '游客试用'}</A>
          <A class="btn ghost" href="/help">帮助与示例</A>
        </div>
      </main>
    </div>
  )
}
