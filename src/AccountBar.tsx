import { A, useLocation, useNavigate } from '@solidjs/router'
import { Show, createEffect, createSignal, onCleanup, onMount, type ParentProps } from 'solid-js'
import { Brand, SiteFooter, ThemeButton, dark, toggleTheme } from './Brand'
import { CommandPalette, openCommandPalette } from './CommandPalette'
import { dialogTrigger } from './confirmation'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { SessionSidebar } from './SessionSidebar'
import { authUser, loggedIn, pb } from './pb'
import type { CalculatorMode } from './types'

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : undefined

export function AccountAvatar() {
  const initial = () => {
    const name = String(authUser()?.name || '').trim() || (loggedIn() ? '用户' : '访客')
    return graphemes?.segment(name).containing(0)?.segment ?? [...name][0]
  }
  return <span class="avatar" aria-hidden="true">{initial()}</span>
}

function sidebarStartsCollapsed() {
  try {
    const saved = localStorage.getItem('aiggb.sidebar-collapsed')
    if (saved === 'true' || saved === 'false') return saved === 'true'
  } catch { /* The sidebar works without storage. */ }
  return window.matchMedia('(min-width: 861px) and (max-width: 1200px)').matches
}

export function SitePage(props: ParentProps) {
  return <div class="subpage">
    <AccountBar />
    {props.children}
    <SiteFooter />
  </div>
}

export function AccountBar(props: ParentProps<{ workbenchMode?: CalculatorMode; sessionId?: string | null; home?: boolean }>) {
  const navigate = useNavigate()
  const location = useLocation()
  const mobileLayout = window.matchMedia('(max-width: 860px)')
  const [mobile, setMobile] = createSignal(mobileLayout.matches)
  const [drawerOpen, setDrawerOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(sidebarStartsCollapsed())
  const hasSessions = () => loggedIn() && Boolean(props.workbenchMode)
  const workspace = () => Boolean(props.workbenchMode)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform)
  let menu: HTMLDialogElement | undefined
  let trigger: HTMLButtonElement | undefined
  onMount(() => {
    const changeLayout = () => {
      setMobile(mobileLayout.matches)
      if (!mobileLayout.matches) close()
    }
    const onShortcut = (event: KeyboardEvent) => {
      if (workspace() && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b' && !event.shiftKey && !event.altKey) {
        if (mobileLayout.matches || document.querySelector('dialog[open]')) return
        event.preventDefault()
        toggleSidebar()
      }
    }
    mobileLayout.addEventListener('change', changeLayout)
    window.addEventListener('keydown', onShortcut)
    onCleanup(() => {
      mobileLayout.removeEventListener('change', changeLayout)
      window.removeEventListener('keydown', onShortcut)
    })
  })
  createEffect(() => { location.pathname; location.search; close() })
  onCleanup(() => menu?.close())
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
    <a class="nav-item" href="#examples" onClick={close}>互动例题</a>
    <a class="nav-item" href="#modules" onClick={close}>数学工具</a>
  </>
  const links = () => <>
    <A href="/" end class="nav-item" activeClass="active" aria-label="首页" title="首页" onClick={close}><Icon name="triangle" /><span>首页</span></A>
    <Show when={loggedIn()} fallback={<A href="/try" class="nav-item" activeClass="active" aria-label="体验画板" title="体验画板" onClick={close}><Icon name="squares-four" /><span>体验画板</span></A>}>
      <A href={props.workbenchMode ? `/dashboard?mode=${props.workbenchMode}` : '/dashboard'} class="nav-item" activeClass="active" aria-label="工作台" title="工作台" onClick={close}><Icon name="chat-circle-text" /><span>工作台</span></A>
      <A href="/workspace" class="nav-item" activeClass="active" aria-label="作图工作区" title="作图工作区" onClick={close}><Icon name="squares-four" /><span>作图工作区</span></A>
      <A href="/settings" class="nav-item" activeClass="active" aria-label="账户设置" title="账户设置" onClick={close}><Icon name="gear-six" /><span>账户设置</span></A>
    </Show>
  </>
  const brand = () => <Brand onClick={close} />
  return <>
    <a class="skip-link" href="#main-content" onClick={skipToMain}>跳到主要内容</a>
    <Show when={workspace()}>
      <aside id="desktop-sidebar" class="sidebar" classList={{ collapsed: collapsed() }}>
        {brand()}<nav aria-label="主导航">{links()}</nav>
        <Show when={!mobile() && hasSessions()}>
          <SessionSidebar mode={props.workbenchMode!} sessionId={props.sessionId} enabled={!collapsed()} />
        </Show>
        <div class="sidebar-bottom">
          <div class="rule" />
          <A href={loggedIn() ? '/settings' : '/login'} class="profile" aria-label={loggedIn() ? '管理你的账户' : '登录以保存云端会话'}>
            <AccountAvatar />
            <span class="profile-meta">{String(authUser()?.name || '访客')}<small>{loggedIn() ? '管理你的账户' : '登录以保存云端会话'}</small></span>
          </A>
          <div class="legal-links">
            <A href="/help" onClick={close}>帮助与示例</A>
            <A href="/privacy">隐私政策</A>
            <A href="/terms">用户协议</A>
          </div>
        </div>
      </aside>
    </Show>
    <dialog id="mobile-sidebar" class="mobile-navigation" ref={menu} aria-label="导航菜单" onClose={() => setDrawerOpen(false)}>
      <div class="mobile-navigation-head">
        {brand()}
        <button class="btn ghost" type="button" onClick={close}>关闭菜单 <Icon name="x" /></button>
      </div>
      <nav aria-label="主导航">{links()}<Show when={props.home}>{homeSections()}</Show></nav>
      <Show when={mobile() && hasSessions()}>
        <SessionSidebar mode={props.workbenchMode!} sessionId={props.sessionId} enabled={drawerOpen()} onNavigate={close} />
      </Show>
      <Show when={!loggedIn()}>
        <div class="drawer-account">
          <A class="btn ghost" href="/login" onClick={close}>登录</A>
          <A class="btn" href="/register" onClick={close}>注册</A>
        </div>
      </Show>
      <div class="legal-links">
        <A href="/help" onClick={close}>帮助与示例</A>
        <A href="/privacy">隐私政策</A>
        <A href="/terms">用户协议</A>
      </div>
      <Show when={workspace()}>
        <div class="drawer-tools">
          <button class="btn ghost" type="button" onClick={toggleTheme}>
            <Icon name={dark() ? 'sun' : 'moon'} />{dark() ? '切换浅色' : '切换深色'}
          </button>
          <Show when={loggedIn()}>
            <button class="btn ghost" type="button" onClick={logout}>
              <Icon name="logout" />退出登录
            </button>
          </Show>
        </div>
      </Show>
    </dialog>
    <header class="topbar" classList={{ 'workspace-topbar': workspace(), 'site-topbar': !workspace() }}>
      <Show when={workspace()}>
        <button class="icon-btn sidebar-toggle" type="button" aria-controls="desktop-sidebar" aria-expanded={!collapsed()}
          aria-label={collapsed() ? '展开侧栏' : '折叠侧栏'} title={collapsed() ? '展开侧栏 (Ctrl+B)' : '折叠侧栏 (Ctrl+B)'} onClick={toggleSidebar}>
          <Icon name="sidebar" />
        </button>
      </Show>
      <button ref={trigger} class="icon-btn mobile-menu" type="button" aria-haspopup="dialog" aria-controls="mobile-sidebar" aria-expanded={drawerOpen()} aria-label="打开导航" onClick={dialogTrigger(openDrawer)}>
        <Icon name="list" />
      </button>
      <Show when={workspace()} fallback={
        <>
          {brand()}
          <nav aria-label="主导航">
            <Show when={props.home} fallback={
              <Show when={loggedIn()} fallback={<A class="nav-item" href="/try">体验画板</A>}>
                <A class="nav-item" activeClass="active" href="/dashboard">工作台</A>
                <A class="nav-item" href="/workspace">作图工作区</A>
                <A class="nav-item" activeClass="active" href="/settings">账户设置</A>
              </Show>
            }>{homeSections()}</Show>
            <A class="nav-item" activeClass="active" href="/help">使用指南<Icon name="arrow-right" /></A>
            <Show when={props.home && loggedIn()}><A class="nav-item" href="/dashboard">工作台</A></Show>
          </nav>
        </>
      }>{props.children}</Show>
      <div class="topbar-gap" />
      <button
        type="button"
        class="command-trigger wide-cmd"
        aria-label="打开快捷命令面板"
        title={`快捷命令面板 (${isMac ? '⌘K' : 'Ctrl+K'})`}
        onClick={openCommandPalette}
      >
        <Icon name="search" />
        <Show when={!workspace()}><span>搜索或命令</span></Show>
        <kbd>{isMac ? '⌘K' : 'Ctrl+K'}</kbd>
      </button>
      <ThemeButton />
      <Show when={loggedIn()} fallback={
        <div class="auth-links">
          <A href="/login">登录</A>
          <A class="btn ghost" href="/register">注册</A>
        </div>
      }>
        <MenuButton class="user-menu" label={String(authUser()?.name || '用户')} trigger={
          <>
            <AccountAvatar />
            <span class="user-name">{String(authUser()?.name || '用户')}</span>
            <Icon name="caret-down" />
          </>
        }>
          <div class="account-summary">
            <strong>{String(authUser()?.name || '用户')}</strong>
            <small title={String(authUser()?.email || '')}>{String(authUser()?.email || '')}</small>
          </div>
          <A href="/dashboard"><Icon name="chat-circle-text" />我的工作台</A>
          <A href="/settings/models"><Icon name="sliders" />模型偏好</A>
          <A href="/settings"><Icon name="gear-six" />账户设置</A>
          <A href="/help"><Icon name="book" />帮助与示例</A>
          <hr />
          <button type="button" class="menu-danger" onClick={logout}><Icon name="logout" />退出登录</button>
        </MenuButton>
      </Show>
    </header>
    <CommandPalette dark={dark()} onToggleTheme={toggleTheme} />
  </>
}
