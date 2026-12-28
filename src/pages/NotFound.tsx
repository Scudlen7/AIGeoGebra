import { A } from '@solidjs/router'
import { SitePage } from '../AccountBar'
import { Icon } from '../Icon'
import { loggedIn } from '../pb'

export function NotFound() {
  return (
    <SitePage>
      <main id="main-content" class="page empty-panel">
        <span class="notfound-mark" aria-hidden="true">4<img src="/design/orbit.svg" alt="" />4</span>
        <h1>找不到这个页面</h1>
        <p>链接可能有误，或页面已被移除。</p>
        <div class="notfound-actions">
          <A class="btn" href="/">返回首页 <Icon name="arrow-right" /></A>
          <A class="btn ghost" href={loggedIn() ? '/dashboard' : '/try'}>{loggedIn() ? '前往工作台' : '游客试用'}</A>
          <A class="btn ghost" href="/help">帮助与示例</A>
        </div>
      </main>
    </SitePage>
  )
}
