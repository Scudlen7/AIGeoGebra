import { A, useLocation, useNavigate } from '@solidjs/router'
import { Show, createEffect, createSignal, onCleanup, onMount, type ParentProps } from 'solid-js'
import { CommandPalette, openCommandPalette } from './CommandPalette'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { SessionSidebar } from './SessionSidebar'
import { authUser, loggedIn, pb } from './pb'
import type { CalculatorMode } from './types'

function sidebarStartsCollapsed() {
  try {
    const saved = localStorage.getItem('aiggb.sidebar-collapsed')
    if (saved === 'true' || saved === 'false') return saved === 'true'
  } catch { /* The sidebar works without storage. */ }
  return window.matchMedia('(min-width: 861px) and (max-width: 1200px)').matches
}

function breadcrumbLabel(pathname: string) {
  if (/^\/dashboard\/?$/i.test(pathname)) return '工作台'
  if (/^\/settings\/models\/?$/i.test(pathname)) return '账户设置 / 模型偏好'
  if (/^\/settings\/security\/?$/i.test(pathname)) return '账户设置 / 账户安全'
  if (/^\/settings\/data\/?$/i.test(pathname)) return '账户设置 / 数据管理'
  if (/^\/settings\/?$/i.test(pathname)) return '账户设置'
  if (/^\/help\/?$/i.test(pathname)) return '帮助与示例'
  if (/^\/privacy\/?$/i.test(pathname)) return '法律文档 / 隐私政策'
  if (/^\/terms\/?$/i.test(pathname)) return '法律文档 / 用户协议'
  if (/^\/share\//i.test(pathname)) return '公开只读分享'
  return '页面未找到'
}

export function AccountBar(props: ParentProps<{ workbenchMode?: CalculatorMode; sessionId?: string | null; home?: boolean; onThemeChange?: (dark: boolean) => void }>) {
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
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform)
  let menu: HTMLDialogElement | undefined
  let trigger: HTMLButtonElement | undefined
  onMount(() => {
    try { setDark(localStorage.getItem('aiggb.theme') === 'dark') } catch { /* Storage may be disabled. */ }
    const changeLayout = () => {
      setMobile(mobileLayout.matches)
      if (!mobileLayout.matches) close()
    }
    const onShortcut = (event: KeyboardEvent) => {
      if (!props.home && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b' && !event.shiftKey && !event.altKey) {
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
  createEffect(() => {
    const theme = dark() ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    props.onThemeChange?.(dark())
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark() ? '#091119' : '#f4f7f9')
  })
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
  const brand = () => <A class="brand" href="/" aria-label="AI GeoGebra 首页" onClick={close}><img src={props.home ? '/design/orbit.svg' : '/design/mark.svg'} alt="" /><span>AI GeoGebra</span></A>
  return <>
    <a class="skip-link" href="#main-content" onClick={skipToMain}>跳到主要内容</a>
    <Show when={!props.home}>
      <aside id="desktop-sidebar" class="sidebar" classList={{ collapsed: collapsed() }}>
        {brand()}<nav aria-label="主导航">{links()}</nav>
        <Show when={!mobile() && hasSessions()}>
          <SessionSidebar mode={props.workbenchMode!} sessionId={props.sessionId} enabled={!collapsed()} />
        </Show>
        <div class="sidebar-bottom">
          <div class="rule" />
          <A href={loggedIn() ? '/settings' : '/login'} class="profile" aria-label={loggedIn() ? '管理你的账户' : '登录以保存云端会话'}>
            <span class="avatar">{String(authUser()?.name || '访').slice(0, 1)}</span>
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
      <Show when={(props.home || workspace()) && !loggedIn()}>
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
    <header class="topbar" classList={{ 'workspace-topbar': workspace(), 'home-topbar': props.home }}>
      <Show when={!props.home}>
        <button class="icon-btn sidebar-toggle" type="button" aria-controls="desktop-sidebar" aria-expanded={!collapsed()}
          aria-label={collapsed() ? '展开侧栏' : '折叠侧栏'} title={collapsed() ? '展开侧栏 (Ctrl+B)' : '折叠侧栏 (Ctrl+B)'} onClick={toggleSidebar}>
          <Icon name="sidebar" />
        </button>
      </Show>
      <button ref={trigger} class="icon-btn mobile-menu" type="button" aria-controls="mobile-sidebar" aria-expanded={drawerOpen()} aria-label="打开导航" onClick={openDrawer}>
        <Icon name="list" />
      </button>
      <Show when={workspace() || props.home} fallback={<span class="breadcrumb">{breadcrumbLabel(location.pathname)}</span>}>
        {props.children}
      </Show>
      <Show when={props.home}>
        {brand()}
        <nav aria-label="主导航">
          {homeSections()}
          <A class="nav-item" href="/help">使用指南<Icon name="arrow-right" /></A>
          <Show when={loggedIn()}><A class="nav-item" href="/dashboard">工作台</A></Show>
        </nav>
      </Show>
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
      <button class="icon-btn theme-btn" type="button" aria-label={dark() ? '切换浅色' : '切换深色'} title={dark() ? '切换浅色' : '切换深色'} onClick={toggleTheme}>
        <Icon name={dark() ? 'sun' : 'moon'} />
      </button>
      <Show when={loggedIn()} fallback={
        <div class="auth-links">
          <A href="/login">登录</A>
          <A class="btn ghost" href="/register">注册<Show when={!props.home}><Icon name="arrow-right" /></Show></A>
        </div>
      }>
        <MenuButton class="user-menu" label={props.home ? String(authUser()?.name || '用户') : undefined} trigger={
          <>
            <span class="avatar" aria-hidden="true">{String(authUser()?.name || '用户').slice(0, 1)}</span>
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
