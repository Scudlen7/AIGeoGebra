import { A, useNavigate } from '@solidjs/router'
import './help.css'
import { For, Show } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { draftWorkspacePath } from '../api'
import { modeList } from '../modes'
import { loggedIn } from '../pb'
import type { CalculatorMode } from '../types'

const shortcuts = [
  { key: 'Enter', desc: '发送当前问题' },
  { key: 'Shift + Enter', desc: '在输入框内换行' },
  { key: 'Ctrl / ⌘ + Enter', desc: '全局快捷发送' },
  { key: 'Ctrl / ⌘ + K', desc: '打开快捷命令面板（搜会话、切模式、导出）' },
  { key: 'Ctrl / ⌘ + B', desc: '折叠或展开桌面侧栏' },
  { key: 'Esc', desc: '停止生成、关闭弹窗或退出专注画板' },
]

const faqs = [
  {
    q: '为什么画板加载较慢或提示超时？',
    a: '画板脚本从官方 CDN（geogebra.org）动态加载，首次访问受网络环境影响可能需要 10~30 秒。若失败请点击「重新加载」重试。',
  },
  {
    q: '个人 API Key 是否安全？',
    a: '提交的 Key 仅在服务端使用 AES-256-GCM 结合用户身份与接口上下文加密保存，绝不会以明文返回浏览器或记录在前端日志中。',
  },
  {
    q: '访客试用会话和云端会话有什么区别？',
    a: '访客在 /try 的操作仅存储在当前浏览器 localStorage；登录后新建的会话会自动同步至云端并支持跨设备恢复、缩略图墙与公开只读分享。',
  },
  {
    q: '如何保存可打印的教学讲义？',
    a: '在工作区点击右上角「导出 → 导出讲义 (PDF)」，浏览器将自动排版对话、KaTeX 公式与画板图像，在打印窗口选择「另存为 PDF」即可。',
  },
]

export function Help() {
  const navigate = useNavigate()

  function tryExample(mode: CalculatorMode, prompt: string) {
    const path = loggedIn() ? draftWorkspacePath(mode) : `/try?mode=${mode}`
    sessionStorage.setItem('aiggb.landing-draft', JSON.stringify({
      path, mode, prompt, createdAt: Date.now(),
    }))
    navigate(path)
  }

  return (
    <div class="subpage">
      <AccountBar />
      <main class="page help-page" id="main-content">
        <header class="help-head">
          <div>
            <h1>帮助与示例</h1>
            <p class="lede">点击任意示例即可一键带入对应计算器画板，支持键盘快捷操作与多模态上传。</p>
          </div>
          <Show when={loggedIn()}>
            <A class="btn" href="/workspace" onClick={() => localStorage.removeItem('aiggb.onboarded')}>
              <Icon name="refresh" />重看新手引导
            </A>
          </Show>
        </header>

        <section class="help-section" aria-labelledby="help-shortcuts-title">
          <h2 id="help-shortcuts-title">常用快捷键</h2>
          <div class="shortcut-grid">
            <For each={shortcuts}>{(item) => (
              <div class="shortcut-item">
                <kbd>{item.key}</kbd>
                <span>{item.desc}</span>
              </div>
            )}</For>
          </div>
        </section>

        <div class="help-modes-grid">
          <For each={modeList}>{(mode) => (
            <section class="help-mode-card">
              <div class="help-mode-head">
                <span class="module-symbol" data-mode={mode.id}><Icon name={mode.icon} /></span>
                <div>
                  <h2>{mode.fullLabel}</h2>
                  <p>{mode.shortDesc}</p>
                </div>
              </div>
              <ul class="help-examples">
                <For each={mode.examples}>{(example) => (
                  <li>
                    <button type="button" onClick={() => tryExample(mode.id, example)}>
                      <span>{example}</span>
                      <span class="help-try-cta">试用 <Icon name="arrow-right" /></span>
                    </button>
                  </li>
                )}</For>
              </ul>
            </section>
          )}</For>
        </div>

        <section class="help-section" aria-labelledby="help-faq-title">
          <h2 id="help-faq-title">常见问题</h2>
          <div class="faq-list">
            <For each={faqs}>{(faq) => (
              <details class="faq-item">
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            )}</For>
          </div>
        </section>

        <section class="help-section help-privacy-box">
          <div>
            <h2>保存、导出与隐私</h2>
            <p>仅在主动开启分享后，持有链接的人才能查看会话。随时可在工作区关闭或重置链接。请勿上传包含姓名、学号等个人信息的图片。</p>
          </div>
          <A class="btn ghost" href="/privacy">阅读隐私政策 <Icon name="arrow-right" /></A>
        </section>
      </main>
    </div>
  )
}
