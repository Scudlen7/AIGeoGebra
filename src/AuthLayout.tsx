import { A } from '@solidjs/router'
import { Show, type JSX } from 'solid-js'

export function AuthLayout(props: { title: string; description: string; alternate?: { href: string; label: string }; children: JSX.Element }) {
  return (
    <div class="auth-layout">
      <header class="auth-header">
        <A class="auth-brand" href="/" aria-label="AI GeoGebra 首页">
          <img src="/design/mark.svg" alt="" width="24" height="24" />
          <span>AI GeoGebra</span>
        </A>
        <nav class="auth-nav" aria-label="认证导航">
          <A class="auth-home-link" href="/">返回首页</A>
          <Show when={props.alternate}>{(link) => <A class="btn ghost" href={link().href}>{link().label}</A>}</Show>
        </nav>
      </header>
      <main id="main-content" class="auth-card">
        <header class="auth-card-head">
          <h1>{props.title}</h1>
          <p>{props.description}</p>
        </header>
        {props.children}
      </main>
    </div>
  )
}
