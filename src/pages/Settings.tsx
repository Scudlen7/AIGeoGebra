import { A, Navigate, useLocation } from '@solidjs/router'
import './settings.css'
import { For, Show, createSignal, onCleanup, onMount, type ParentProps } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'

const groups = [
  { label: '工作区', categories: [
    { href: '/settings/models', label: '模型偏好', description: '管理供应商并选择默认模型', icon: 'cube' },
  ] },
  { label: '账户', categories: [
    { href: '/settings/security', label: '账户安全', description: '管理昵称、邮箱和密码', icon: 'gear-six' },
    { href: '/settings/data', label: '数据管理', description: '导出会话、清理缓存或删除账号', icon: 'database' },
  ] },
]

const legacySections: Record<string, string> = {
  '#model': '/settings/models',
  '#account': '/settings/security',
  '#data': '/settings/data',
}

export function SettingsIndex() {
  const location = useLocation()
  const media = window.matchMedia('(max-width: 860px)')
  const [mobile, setMobile] = createSignal(media.matches)
  const update = () => setMobile(media.matches)
  onMount(() => {
    media.addEventListener('change', update)
    onCleanup(() => media.removeEventListener('change', update))
  })
  const destination = () => legacySections[location.hash] || (mobile() ? '' : '/settings/models')
  return <Show when={destination()} keyed>{(href) => <Navigate href={href} />}</Show>
}

export function Settings(props: ParentProps) {
  const location = useLocation()
  return (
    <div class="subpage">
      <AccountBar />
      <main id="main-content" class="settings-page" data-overview={location.pathname.replace(/\/$/, '') === '/settings'}>
        <div class="settings-rail">
          <Show when={location.pathname.replace(/\/$/, '') === '/settings'} fallback={<h2>账户设置</h2>}><h1>账户设置</h1></Show>
          <nav class="settings-nav" aria-label="设置分类">
            <For each={groups}>{(group) => (
              <div class="settings-nav-group" role="group" aria-label={group.label}>
                <p aria-hidden="true">{group.label}</p>
                <For each={group.categories}>{(category) => (
                  <A href={category.href} end activeClass="active" aria-label={category.label}>
                    <Icon name={category.icon} />
                    <span>{category.label}<small>{category.description}</small></span>
                    <Icon name="arrow-right" />
                  </A>
                )}</For>
              </div>
            )}</For>
          </nav>
        </div>
        <div class="settings-content">
          <A class="back-link settings-back" href="/settings"><span aria-hidden="true">←</span> 返回设置</A>
          {props.children}
        </div>
      </main>
    </div>
  )
}
