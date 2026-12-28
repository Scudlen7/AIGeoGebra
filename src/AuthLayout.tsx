import { A } from '@solidjs/router'
import './pages/auth.css'
import { Show, type JSX } from 'solid-js'

export function AuthLayout(props: {
  title: string
  description: string
  showcase?: boolean
  alternate?: { href: string; label: string; prompt?: string }
  children: JSX.Element
}) {
  const brand = () => (
    <A class="auth-brand" href="/" aria-label="AI GeoGebra 首页">
      <img src="/design/mark.svg" alt="" width="24" height="24" />
      <span>AI GeoGebra</span>
    </A>
  )
  return (
    <div class="auth-layout" classList={{ 'auth-split': props.showcase }}>
      <Show when={!props.showcase}>
        <header class="auth-header">
          {brand()}
          <nav class="auth-nav" aria-label="认证导航">
            <A class="auth-home-link" href="/">返回首页</A>
            <Show when={props.alternate}>{(link) => <A class="btn ghost" href={link().href}>{link().label}</A>}</Show>
          </nav>
        </header>
      </Show>
      <main id="main-content" class="auth-card">
        <Show when={props.showcase}>{brand()}</Show>
        <header class="auth-card-head">
          <h1>{props.title}</h1>
          <p>{props.description}</p>
        </header>
        {props.children}
        <Show when={props.showcase && props.alternate}>{(link) => (
          <p class="auth-alternate">{link().prompt} <A href={link().href}>{link().label}</A></p>
        )}</Show>
      </main>
      <Show when={props.showcase}>
        <aside class="auth-showcase" aria-label="关于 AI GeoGebra">
          <div>
            <p>AI GeoGebra</p>
            <h2>让抽象的数学，<br />流动起来</h2>
            <small>用自然语言驱动真实几何、函数、3D 与符号计算引擎</small>
          </div>
        </aside>
      </Show>
    </div>
  )
}
