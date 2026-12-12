import { A } from '@solidjs/router'
import { For, Show } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { modeList } from '../modes'
import { loggedIn } from '../pb'

export function Help() {
  return <div class="subpage">
    <AccountBar />
    <main class="page help-page" id="main-content">
      <h1>帮助与示例</h1>
      <p>输入题目后按 Enter 发送，Shift+Enter 换行，Esc 停止。手机上点击发送箭头，再切到画板查看结果。</p>
      <Show when={loggedIn()}><A class="btn" href="/workspace" onClick={() => localStorage.removeItem('aiggb.onboarded')}>重看新手引导</A></Show>
      <For each={modeList}>{mode => <section>
        <h2>{mode.id === 'cas' ? '符号计算（CAS）' : mode.label}</h2>
        <p>{mode.empty}</p>
        <ul><For each={mode.examples}>{example => <li>{example}</li>}</For></ul>
      </section>}</For>
      <h2>保存、导出与隐私</h2>
      <p>登录后发送第一条消息即可保存到云端。使用导出菜单下载图片、矢量图或 JSON，在打印窗口选择另存为 PDF 即可保存讲义。</p>
      <p>仅在主动开启分享后，持有链接的人才能查看会话。重置或关闭链接可停止旧链接访问。请勿上传包含姓名、学号等个人信息的图片。</p>
      <A href="/privacy">阅读隐私政策</A>
    </main>
  </div>
}
