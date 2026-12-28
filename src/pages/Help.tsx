import { A, useNavigate } from '@solidjs/router'
import './help.css'
import { For, Show } from 'solid-js'
import { SitePage } from '../AccountBar'
import { Icon } from '../Icon'
import { toast } from '../Toast'
import { draftWorkspacePath, prepareQuestion } from '../api'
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
    a: '首次使用会从 geogebra.org 下载画板组件，等待时可以先输入题目。如果加载超时，检查网络后点「重新加载」，已输入的题目会保留。',
  },
  {
    q: '个人 API Key 是否安全？',
    a: '提交的 Key 仅在服务端使用 AES-256-GCM 结合用户身份与接口上下文加密保存，绝不会以明文返回浏览器或记录在前端日志中。',
  },
  {
    q: '访客试用会话和云端会话有什么区别？',
    a: '访客的会话保存在当前浏览器。登录后新建的会话会自动同步到云端，可以换设备继续，也能生成只读分享链接。',
  },
  {
    q: '如何保存可打印的教学讲义？',
    a: '在画板就绪后，打开右上角的「导出」或「更多」，选择「导出讲义 (PDF)」。在打印窗口里选择「另存为 PDF」即可。',
  },
]

export function Help() {
  const navigate = useNavigate()

  function tryExample(mode: CalculatorMode, prompt: string) {
    const path = loggedIn() ? draftWorkspacePath(mode) : `/try?mode=${mode}`
    const message = prepareQuestion(path, mode, prompt)
    if (message) return toast(message, 'error')
    navigate(path)
  }

  return (
    <SitePage>
      <main class="page help-page" id="main-content">
        <header class="help-head">
          <div>
            <h1 class="page-title">帮助与示例</h1>
            <p class="lede">选一道例题带到画板，改好条件后再发送。</p>
          </div>
          <nav aria-label="指南目录">
            <a href="#help-shortcuts-title">常用快捷键<Icon name="arrow-down" /></a>
            <a href="#help-faq-title">常见问题<Icon name="arrow-down" /></a>
            <Show when={loggedIn()}>
              <A href="/workspace" onClick={() => localStorage.removeItem('aiggb.onboarded')}>
                <Icon name="refresh" />重看新手引导
              </A>
            </Show>
          </nav>
        </header>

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
                      <Icon name="arrow-right" />
                    </button>
                  </li>
                )}</For>
              </ul>
            </section>
          )}</For>
        </div>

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

        <section class="help-section" aria-labelledby="help-faq-title">
          <h2 id="help-faq-title">常见问题</h2>
          <div class="faq-list">
            <For each={faqs}>{(faq) => (
              <details class="faq-item disclosure">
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
    </SitePage>
  )
}
