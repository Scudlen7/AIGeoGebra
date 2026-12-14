import { A, useLocation, useNavigate } from '@solidjs/router'
import { Show, createEffect, createSignal, onCleanup, onMount, type ParentProps } from 'solid-js'
import { authUser, loggedIn, pb } from './pb'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { SessionSidebar } from './SessionSidebar'
import type { CalculatorMode } from './types'

function sidebarStartsCollapsed() {
  try {
    const saved = localStorage.getItem('aiggb.sidebar-collapsed')
    if (saved === 'true' || saved === 'false') return saved === 'true'
  } catch { /* The sidebar works without storage. */ }
  return window.matchMedia('(min-width: 861px) and (max-width: 1200px)').matches
}

export function AccountBar(props: ParentProps<{ workbenchMode?: CalculatorMode; sessionId?: string | null; home?: boolean }>) {
  const navigate = useNavigate()
  const location = useLocation()
  const mobileLayout = window.matchMedia('(max-width: 860px)')
  const [mobile, setMobile] = createSignal(mobileLayout.matches)
  const [drawerOpen, setDrawerOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(sidebarStartsCollapsed())
  const [dark, setDark] = createSignal(document.documentElement.dataset.theme === 'dark')
  const hasSessions = () => loggedIn() && Boolean(props.workbenchMode)
  const overview = () => /^\/dashboard\/?$/i.test(location.pathname)
  const workspace = () => Boolean(props.workbenchMode) && !overview()
  let menu: HTMLDialogElement | undefined
  let trigger: HTMLButtonElement | undefined
  onMount(() => {
    try { setDark(localStorage.getItem('aiggb.theme') === 'dark') } catch { /* Storage may be disabled. */ }
    const changeLayout = () => {
      setMobile(mobileLayout.matches)
      if (!mobileLayout.matches) close()
    }
    mobileLayout.addEventListener('change', changeLayout)
    onCleanup(() => mobileLayout.removeEventListener('change', changeLayout))
  })
  createEffect(() => { document.documentElement.dataset.theme = dark() ? 'dark' : 'light' })
  createEffect(() => { location.pathname; location.search; close() })
  onCleanup(() => menu?.close())
  function toggleTheme() {
    setDark(!dark())
    try { localStorage.setItem('aiggb.theme', dark() ? 'dark' : 'light') } catch { /* Theme still works in memory. */ }
  }
  function toggleSidebar() {
    const next = !collapsed()
    setCollapsed(next)
    try { localStorage.setItem('aiggb.sidebar-collapsed', String(next)) } catch { /* Keep the current choice in memory. */ }
  }
  function openDrawer() {
    menu?.showModal()
    setDrawerOpen(Boolean(menu?.open))
  }
  function close() {
    if (!menu?.open) return
    menu.close()
    setDrawerOpen(false)
    trigger?.focus()
  }
  function skipToMain(event: MouseEvent) {
    const main = document.getElementById('main-content')
    if (!main) return
    event.preventDefault()
    main.tabIndex = -1
    main.focus()
    main.scrollIntoView({ block: 'start' })
  }
  function logout() { pb.authStore.clear(); close(); navigate('/') }
  const homeSections = () => <>
    <a class="nav-item" href="#modules" onClick={close}>数学模块</a>
    <a class="nav-item" href="#example" onClick={close}>交互示例</a>
  </>
  const links = () => <>
    <A href="/" end class="nav-item" activeClass="active" aria-label="首页" title="首页" onClick={close}><Icon name="triangle" /><span>首页</span></A>
    <Show when={loggedIn()} fallback={<A href="/try" class="nav-item" activeClass="active" aria-label="体验画板" title="体验画板" onClick={close}><Icon name="squares-four" /><span>体验画板</span></A>}>
      <A href={props.workbenchMode ? `/dashboard?mode=${props.workbenchMode}` : '/dashboard'} class="nav-item" activeClass="active" aria-label="工作台" title="工作台" onClick={close}><Icon name="chat-circle-text" /><span>工作台</span></A>
      <A href="/workspace" class="nav-item" activeClass="active" aria-label="作图工作区" title="作图工作区" onClick={close}><Icon name="squares-four" /><span>作图工作区</span></A>
      <A href="/settings" class="nav-item" activeClass="active" aria-label="账户设置" title="账户设置" onClick={close}><Icon name="gear-six" /><span>账户设置</span></A>
    </Show>
  </>
  const brand = () => <A class="brand" href="/" aria-label="AI GeoGebra 首页" onClick={close}><img src="/design/mark.svg" alt="" /><span>AI GeoGebra</span></A>
  return <>
    <a class="skip-link" href="#main-content" onClick={skipToMain}>跳到主要内容</a>
    <Show when={!props.home}>
    <aside id="desktop-sidebar" class="sidebar" classList={{ collapsed: collapsed() }}>
      {brand()}<nav aria-label="主导航">{links()}</nav>
      <Show when={!mobile() && hasSessions()}>
        <SessionSidebar mode={props.workbenchMode!} sessionId={props.sessionId} enabled={!collapsed()} />
      </Show>
      <div class="sidebar-bottom"><div class="rule" /><A href={loggedIn() ? '/settings' : '/login'} class="profile" aria-label={loggedIn() ? '管理你的账户' : '登录以保存云端会话'}><span class="avatar">{String(authUser()?.name || '访').slice(0, 1)}</span><span>{String(authUser()?.name || '访客')}<small>{loggedIn() ? '管理你的账户' : '登录以保存云端会话'}</small></span></A><div class="legal-links"><A href="/help" onClick={close}>帮助与示例</A><A href="/privacy">隐私政策</A><A href="/terms">用户协议</A></div></div>
    </aside>
    </Show>
    <dialog id="mobile-sidebar" class="mobile-navigation" ref={menu} aria-label="导航菜单" onClose={() => setDrawerOpen(false)}>
      <div class="mobile-navigation-head">{brand()}<button class="btn ghost" type="button" onClick={close}>关闭菜单 <Icon name="x" /></button></div>
      <nav aria-label="主导航">{links()}<Show when={props.home}>{homeSections()}</Show></nav>
      <Show when={mobile() && hasSessions()}>
        <SessionSidebar mode={props.workbenchMode!} sessionId={props.sessionId} enabled={drawerOpen()} onNavigate={close} />
      </Show>
      <Show when={(props.home || workspace()) && !loggedIn()}><div class="drawer-account"><A class="btn ghost" href="/login" onClick={close}>登录</A><A class="btn ghost" href="/register" onClick={close}>注册</A></div></Show>
      <div class="legal-links"><A href="/help" onClick={close}>帮助与示例</A><A href="/privacy" onClick={close}>隐私政策</A><A href="/terms" onClick={close}>用户协议</A></div>
      <Show when={workspace()}>
        <button class="btn ghost" onClick={toggleTheme}>{dark() ? '切换浅色' : '切换深色'}</button>
        <Show when={loggedIn()}><button class="btn ghost" onClick={logout}>退出登录</button></Show>
      </Show>
    </dialog>
    <header class="topbar" classList={{ 'workspace-topbar': workspace(), 'home-topbar': props.home }}>
      <Show when={!props.home}>
        <button class="icon-btn sidebar-toggle" type="button" aria-controls="desktop-sidebar" aria-expanded={!collapsed()}
          aria-label={collapsed() ? '展开侧栏' : '折叠侧栏'} title={collapsed() ? '展开侧栏' : '折叠侧栏'} onClick={toggleSidebar}><Icon name="sidebar" /></button>
      </Show>
      <button ref={trigger} class="icon-btn mobile-menu" type="button" aria-controls="mobile-sidebar" aria-expanded={drawerOpen()} aria-label="打开导航" onClick={openDrawer}><Icon name="list" /></button>
      <Show when={workspace() || props.home} fallback={<span class="breadcrumb">数学探索 / {overview() ? '工作台' : /^\/settings(?:\/|$)/.test(location.pathname) ? '账户设置' : '账户'}</span>}>
        {props.children}
      </Show>
      <Show when={props.home}>
        {brand()}
        <nav aria-label="主导航">{links()}{homeSections()}</nav>
      </Show>
      <div class="topbar-gap" />
      <button class="icon-btn" aria-label={dark() ? '切换浅色' : '切换深色'} onClick={toggleTheme}><Icon name={dark() ? 'sun' : 'moon'} /></button>
      <Show when={loggedIn()} fallback={<div class="auth-links"><A href="/login">登录</A><A class="btn ghost" href="/register">{props.home ? '注册' : '创建账户'}<Show when={!props.home}><Icon name="arrow-right" /></Show></A></div>}>
        <MenuButton class="user-menu" trigger={<><span class="avatar" aria-hidden="true">{String(authUser()?.name || '用户').slice(0, 1)}</span><span>{String(authUser()?.name || '用户')}</span><Icon name="caret-down" /></>}>
          <p class="account-summary">{authUser()?.name}<small>{authUser()?.email}</small></p>
          <A href="/settings">账户设置</A><hr />
          <button type="button" onClick={logout}>退出登录</button>
        </MenuButton>
      </Show>
    </header>
  </>
}
