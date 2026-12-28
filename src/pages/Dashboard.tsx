import { A, useNavigate, useSearchParams } from '@solidjs/router'
import './dashboard.css'
import { deferDelete, pendingDelete, toast } from '../Toast'
import { createEffect, For, Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { SitePage } from '../AccountBar'
import { createConfirmation, dialogTrigger } from '../confirmation'
import { Icon } from '../Icon'
import { Share } from '../Share'
import { sessionVersion, sessionsChanged, sessionTime, sessionTags, topics, draftWorkspacePath, downloadJson, fetchSummary, prepareQuestion, readableError, sessionExport, workspacePath, type UsageSummary } from '../api'
import { isCalculatorMode, modeDefinition, modeList } from '../modes'
import { authUser, pb } from '../pb'
import { fetchProviders } from '../providers'
import { readPendingSession, resumeBoard, writePendingCloud } from '../session'
import type { CalculatorMode } from '../types'

type SessionRecord = { id: string; name: string; mode: CalculatorMode; thumbnail?: string; pinned?: boolean; tags?: string[]; created?: string; updated?: string }

const sessionFields = 'id,name,mode,created,updated,thumbnail,pinned,tags'
const pageSize = 5
const countFormat = new Intl.NumberFormat('zh-CN')
const reminderDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' })

function OrbitLines() {
  return (
    <svg viewBox="0 0 310 220" class="orbit-lines" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="1.15">
        <For each={Array.from({ length: 39 }, (_, i) => i)}>{i =>
          <ellipse cx="166" cy="110" rx="139" ry="62" opacity={0.42 + i * 0.014}
            transform={`rotate(${-62 + i * 2.4} 166 110)`} />
        }</For>
      </g>
      <circle cx="232" cy="51" r="9" fill="#ff702d" stroke="#fff" stroke-width="2" />
    </svg>
  )
}

function UsageTrend(props: { usage: UsageSummary }) {
  const maxDay = () => Math.max(0, ...props.usage.days.map((day) => day.requests))
  const step = () => Math.max(1, Math.ceil(maxDay() / 4))
  const totalWeek = () => props.usage.days.reduce((total, day) => total + day.requests, 0)
  const maxModel = () => Math.max(1, ...props.usage.models.map((item) => item.requests))

  return (
    <div class="dashboard-usage-grid">
      <Show when={props.usage.days.some((day) => day.requests > 0)} fallback={<p class="dashboard-empty dashboard-trend-state">近 7 天暂无请求记录。</p>}>
        <div class="dashboard-chart-wrap">
          <div class="dashboard-period-row">
            <p class="dashboard-period-total">
              <strong>{countFormat.format(totalWeek())}</strong> 次请求
            </p>
            <small class="dashboard-period-unit">（单位：次）</small>
          </div>
          <div class="dashboard-chart">
            <div class="dashboard-chart-axis" aria-hidden="true">
              <For each={[4, 3, 2, 1, 0]}>{(tick) => <span>{countFormat.format(tick * step())}</span>}</For>
            </div>
            <ol class="dashboard-chart-bars" role="list" aria-label="每日请求量">
              <For each={props.usage.days}>{(day) => {
                const label = `${day.date}，${countFormat.format(day.requests)} 次请求`
                const peak = () => day.requests > 0 && day.requests === maxDay()
                return (
                  <li aria-label={label} title={label} classList={{ 'is-peak': peak() }}>
                    <div class="dashboard-chart-track" aria-hidden="true">
                      <span style={{ height: `${day.requests / (4 * step()) * 100}%` }}>
                        <Show when={day.requests}><b>{day.requests}</b></Show>
                      </span>
                    </div>
                    <time dateTime={day.date} aria-hidden="true">{day.date.slice(5)}</time>
                  </li>
                )
              }}</For>
            </ol>
          </div>
        </div>
      </Show>
      <details class="dashboard-model-usage">
        <summary>
          <span class="summary-main">按模型查看请求数</span>
          <small>累计</small>
        </summary>
        <p class="usage-token-total">Token 总量 <strong>{countFormat.format(props.usage.tokens)}</strong></p>
        <Show when={props.usage.models.length > 0} fallback={<p class="empty">还没有请求记录。</p>}>
          <ul role="list">
            <For each={props.usage.models}>{(item) => (
              <li>
                <div class="model-usage-head">
                  <span title={item.model}>{item.model}</span>
                  <strong>{countFormat.format(item.requests)}</strong>
                </div>
                <div class="model-usage-bar" aria-hidden="true">
                  <i style={{ width: `${Math.max(4, item.requests / maxModel() * 100)}%` }} />
                </div>
              </li>
            )}</For>
          </ul>
        </Show>
      </details>
    </div>
  )
}

export function Dashboard() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [summary, setSummary] = createSignal<UsageSummary | null>(null)
  const [usageError, setUsageError] = createSignal('')
  const [sessions, setSessions] = createSignal<SessionRecord[]>([])
  const [loading, setLoading] = createSignal(true)
  const [listError, setListError] = createSignal('')
  const [query, setQuery] = createSignal('')
  const [page, setPage] = createSignal(0)
  const [expanded, setExpanded] = createSignal('')
  const [editing, setEditing] = createSignal(false)
  const [draftName, setDraftName] = createSignal('')
  const [updating, setUpdating] = createSignal(false)
  const [actionError, setActionError] = createSignal('')
  const [createMode, setCreateMode] = createSignal<CalculatorMode>('geometry')
  const [name, setName] = createSignal('')
  const [creating, setCreating] = createSignal(false)
  const [createError, setCreateError] = createSignal('')
  const [sharingId, setSharingId] = createSignal('')
  let search!: HTMLInputElement
  let createDialog!: HTMLDialogElement
  const deletion = createConfirmation()
  const [showReminder, setShowReminder] = createSignal(false)
  let muteReminder!: HTMLInputElement
  const ownerId = authUser()?.id
  const reminderKey = `aiggb.usage-reminder.${ownerId}`
  let disposed = false

  const mode = () => isCalculatorMode(params.mode) ? params.mode : 'geometry'
  const [wall, setWall] = createSignal(false)
  const [tag, setTag] = createSignal('')
  const all = () => !isCalculatorMode(params.mode)
  const entries = createMemo(() => sessions().filter(item => !pendingDelete(item.id)))
  const latest = createMemo(() => resumeBoard(ownerId, entries()))
  const limitWarning = () => {
    const usage = summary()
    return usage?.monthlyQuota && usage.monthlyRequests >= usage.monthlyQuota * 0.9 ? usage.monthlyQuota : null
  }
  const startExample = () => {
    const path = draftWorkspacePath('geometry')
    const message = prepareQuestion(path, 'geometry', modeDefinition('geometry').templates[0].prompt)
    if (message) return toast(message, 'error')
    navigate(path)
  }
  const history = createMemo(() => {
    const needle = query().trim().toLowerCase()
    return entries().filter(item => (all() || item.mode === mode())
      && (!tag() || (Array.isArray(item.tags) ? item.tags : sessionTags(item.name, item.mode)).includes(tag()))
      && (item.name || '未命名会话').toLowerCase().includes(needle))
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
  })
  const pageCount = () => Math.max(1, Math.ceil(history().length / pageSize))
  const currentPage = () => Math.min(page(), pageCount() - 1)
  const visibleSessions = () => history().slice(currentPage() * pageSize, (currentPage() + 1) * pageSize)
  const metrics = [
    { label: '累计请求数', icon: 'chat-circle-text', description: '全部数学模块', value: () => summary()?.requests },
    { label: '云端会话', icon: 'squares-four', description: '已保存的历史会话', value: () => loading() || listError() ? summary()?.sessions : entries().length },
    { label: '本月 AI 用量', icon: 'function', description: '每月 1 日重置', value: () => summary()?.monthlyRequests },
    { label: '近 7 天活跃天数', icon: 'chart-bell', description: '产生过模型请求的天数', value: () => summary()?.days.filter((day) => day.requests > 0).length },
  ]

  async function loadSessions() {
    setLoading(true)
    setListError('')
    try {
      const list = await pb.collection('sessions').getFullList<SessionRecord>({ fields: sessionFields, sort: '-updated' })
      if (!disposed) setSessions(list)
    } catch (reason) {
      if (!disposed) setListError(readableError(reason, '会话读取失败'))
    } finally {
      if (!disposed) setLoading(false)
    }
  }

  async function loadUsage() {
    setUsageError('')
    try {
      const usage = await fetchSummary()
      if (!disposed) setSummary(usage)
    } catch (reason) {
      if (!disposed) setUsageError(readableError(reason, '用量读取失败'))
    }
  }

  onMount(async () => {
    void loadUsage()
    try {
      if (localStorage.getItem(reminderKey) === reminderDate.format()) return
    } catch { /* The reminder still works without storage. */ }
    const providers = await fetchProviders().catch(() => undefined)
    if (!disposed && authUser()?.id === ownerId && providers?.length === 0) setShowReminder(true)
  })
  onCleanup(() => { disposed = true })

  function rememberUsageReminder() {
    if (!muteReminder.checked) return
    try {
      localStorage.setItem(reminderKey, reminderDate.format())
    } catch { /* Closing the dialog still works without storage. */ }
  }

  function showCreateDialog() {
    setCreateMode(mode())
    setName('')
    setCreateError('')
    createDialog.showModal()
  }

  async function createSession(event: Event) {
    event.preventDefault()
    const owner = authUser()?.id
    if (!owner || creating()) return
    setCreateError('')
    setCreating(true)
    try {
      const path = draftWorkspacePath(createMode(), name())
      if (disposed || authUser()?.id !== owner) return
      createDialog.close()
      navigate(path)
    } catch (reason) {
      if (!disposed) setCreateError(readableError(reason, '新建会话失败'))
    } finally {
      if (!disposed) setCreating(false)
    }
  }

  function showPage(index: number) {
    setPage(index)
    setExpanded('')
    setEditing(false)
    setActionError('')
  }

  createEffect(() => {
    sessionVersion()
    void loadSessions()
  })

  async function pin(item: SessionRecord) {
    setUpdating(true)
    try {
      await pb.collection('sessions').update(item.id, { pinned: !item.pinned })
      sessionsChanged()
      toast(item.pinned ? '已取消收藏置顶' : '已收藏置顶', 'success')
      showPage(0)
    } catch (reason) {
      setActionError(readableError(reason, '收藏失败'))
    } finally { setUpdating(false) }
  }

  async function rename(event: Event, item: SessionRecord) {
    event.preventDefault()
    const title = draftName().trim()
    const owner = authUser()?.id
    if (!title || !owner || updating()) return
    setUpdating(true)
    setActionError('')
    try {
      const updated = await pb.collection('sessions').update<SessionRecord>(item.id, { name: title }, { fields: sessionFields })
      const pending = readPendingSession(owner, item.id)
      if (pending) writePendingCloud(owner, pending.mode, { ...pending, name: title })
      if (disposed) return
      toast('已重命名为“' + title + '”', 'success')
      sessionsChanged()
      setSessions((list) => [updated, ...list.filter((record) => record.id !== item.id)])
      showPage(0)
    } catch (reason) {
      if (!disposed) setActionError(readableError(reason, '重命名失败'))
    } finally {
      if (!disposed) setUpdating(false)
    }
  }

  async function exportSession(item: SessionRecord) {
    const owner = authUser()?.id
    if (!owner || updating()) return
    setUpdating(true)
    setActionError('')
    try {
      const record = await pb.collection('sessions').getOne(item.id)
      if (disposed || authUser()?.id !== owner) return
      downloadJson(`session-${record.name || record.id}.json`, sessionExport(record))
      toast('已导出会话 JSON', 'success')
    } catch (reason) {
      if (!disposed) setActionError(readableError(reason, '导出会话失败，请重试'))
    } finally {
      if (!disposed) setUpdating(false)
    }
  }

  return (
    <SitePage>
      <main id="main-content" class="page dashboard-page">
        <section class="dashboard-history" aria-labelledby="session-history">
          <header class="dashboard-head">
            <h1 class="page-title">我的工作台</h1>
            <div class="history-search">
              <Icon name="search" />
              <input type="search" aria-label="搜索会话" placeholder="搜索会话名称" value={query()} ref={search}
                onInput={event => { setQuery(event.currentTarget.value); showPage(0) }} />
              <Show when={query()}>
                <button type="button" aria-label="清除关键词" onClick={() => { setQuery(''); showPage(0); search.focus() }}>
                  <Icon name="x" />
                </button>
              </Show>
            </div>
            <button class="btn" type="button" aria-haspopup="dialog" onClick={dialogTrigger(showCreateDialog)}>
              <Icon name="plus" />新建会话
            </button>
          </header>

          <Show when={!query().trim()}>
            <div class="dashboard-launch">
              <Show when={!loading() && !listError()} fallback={<div class="resume-loading">{listError() ? '暂无可继续的会话' : '正在读取会话…'}</div>}>
                <Show when={latest()} fallback={
                  <button class="recent-drawing" type="button" onClick={startExample}>
                    <span class="recent-meta"><Icon name="triangle" />平面几何 · 入门例题</span>
                    <strong>三角形的<span>外接圆怎么画？</span></strong>
                    <span class="recent-action">试试这道题 <Icon name="arrow-right" /></span>
                    <OrbitLines />
                  </button>
                }>{item =>
                  <A class="recent-drawing" href={workspacePath(item().id)} title={item().name || '未命名会话'}>
                    <span class="recent-meta"><Icon name="clock" />{modeDefinition(item().mode).fullLabel}
                      <Show when={sessionTime(item().updated || item().created)}>{time => <> · {time()}</>}</Show>
                    </span>
                    <strong>{item().name || '未命名会话'}</strong>
                    <span class="recent-action">继续上次 <Icon name="arrow-right" /></span>
                    <OrbitLines />
                  </A>
                }</Show>
              </Show>
              <section class="dashboard-quick-launch" aria-label="快速新建模块会话">
                <h2>快速新建</h2>
                <div>
                  <For each={modeList}>{item => (
                    <button type="button" data-mode={item.id} title={'新建' + item.fullLabel + '会话'}
                      onClick={() => navigate(draftWorkspacePath(item.id))}>
                      <Icon name={item.icon} />{item.id === 'cas' ? '符号计算' : item.fullLabel}
                    </button>
                  )}</For>
                </div>
              </section>
            </div>
          </Show>

          <Show when={limitWarning()}>{limit =>
            <p class="quota-warning" role="status">
              <Icon name="alert" />本月已使用 {summary()?.monthlyRequests} / {limit()} 次 AI 请求
              <A href="/settings/models">管理模型</A>
            </p>
          }</Show>
          <dialog class="trial-notice" open={showReminder()} aria-labelledby="usage-reminder-title"
            aria-describedby="usage-reminder-description">
            <div>
              <h2 id="usage-reminder-title"><Icon name="info" />试用额度提醒</h2>
              <p id="usage-reminder-description">平台每日试用额度有限。可添加个人模型，费用和额度由供应商决定。</p>
            </div>
            <label class="check"><input ref={muteReminder} type="checkbox" />今日不再提醒</label>
            <A href="/settings/models" onClick={rememberUsageReminder}>前往模型偏好</A>
            <button type="button" class="icon-btn" aria-label="关闭" onClick={() => {
              rememberUsageReminder()
              setShowReminder(false)
            }}><Icon name="x" /></button>
          </dialog>

          <div class="dashboard-history-tools">
            <div class="dashboard-panel-heading">
              <h2 id="session-history">历史会话</h2>
              <Show when={!loading() && !listError()}><span>{countFormat.format(history().length)} 条</span></Show>
            </div>
            <div class="dashboard-tools-row">
              <select aria-label="按题型筛选" value={tag()} onChange={event => { setTag(event.currentTarget.value); showPage(0) }}>
                <option value="">全部题型</option>
                <For each={topics}>{topic => <option>{topic}</option>}</For>
              </select>
              <div class="view-switch" role="group" aria-label="视图切换">
                <button type="button" aria-pressed={!wall()} aria-label="列表" title="列表视图" onClick={() => setWall(false)}><Icon name="rows" /></button>
                <button type="button" aria-pressed={wall()} aria-label="缩略图墙" title="缩略图墙视图" onClick={() => setWall(true)}><Icon name="grid" /></button>
              </div>
            </div>
            <nav class="dashboard-filters" aria-label="会话模块">
              <button type="button" aria-pressed={all()} onClick={() => { setParams({ mode: undefined }, { scroll: false }); showPage(0) }}>全部</button>
              <For each={modeList}>{item => (
                <button type="button" aria-pressed={!all() && item.id === mode()} onClick={() => {
                  setParams({ mode: item.id }, { replace: true, scroll: false })
                  showPage(0)
                }}>{item.label}</button>
              )}</For>
            </nav>
          </div>
          <Show when={actionError()}><p class="banner" role="alert">{actionError()}</p></Show>
          <Show when={!loading()} fallback={
            <div class="dashboard-skeleton-list" role="status" aria-label="正在读取你的会话">
              <div class="skel-item" /><div class="skel-item" /><div class="skel-item" />
            </div>
          }>
            <Show when={!listError()} fallback={
              <div class="dashboard-empty">
                <p role="alert">{listError()}</p>
                <button class="btn ghost" type="button" onClick={() => void loadSessions()}>
                  <Icon name="refresh" />重新读取
                </button>
              </div>
            }>
              <Show when={visibleSessions().length > 0} fallback={
                <div class="dashboard-empty">
                  <Show when={query().trim() || tag() || !all()} fallback={
                    <>
                      <h3>还没有保存的会话</h3>
                      <p>在画板发送第一条消息后，题目和作图会保存在这里。</p>
                      <A class="btn ghost" href="/help">浏览例题 <Icon name="arrow-right" /></A>
                    </>
                  }>
                    <h3>没有找到相关会话</h3>
                    <p>{all() ? '全部' : modeDefinition(mode()).label}{query().trim() && ' · “' + query().trim() + '”'}{tag() && ' · ' + tag()}</p>
                    <button class="btn ghost" type="button" onClick={() => {
                      setQuery(''); setTag(''); setParams({ mode: undefined }, { scroll: false }); showPage(0)
                    }}>清除筛选</button>
                  </Show>
                </div>
              }>
                <div class="dashboard-session-head" aria-hidden="true">
                  <span>会话名称</span><span>数学模块</span><span>更新时间</span><span>操作</span>
                </div>
                <ul class="session-list" classList={{ wall: wall() }} role="list">
                  <For each={visibleSessions()}>{(item, index) => {
                    const title = () => item.name || '未命名会话'
                    const definition = modeDefinition(item.mode)
                    return (
                      <li classList={{ 'wall-featured': wall() && index() === 0 && visibleSessions().length === 5 }}>
                        <div class="dashboard-session">
                          <div class="dashboard-session-info">
                            <span class="dashboard-session-media" data-mode={item.mode}>
                              <Show when={item.thumbnail} fallback={<span class="dashboard-session-icon"><Icon name={definition.icon} /></span>}>
                                <img src={item.thumbnail} alt="" />
                              </Show>
                            </span>
                            <div class="dashboard-session-title-wrap">
                              <strong title={title()}>{title()}</strong>
                              <Show when={item.pinned}><span class="pin-badge">已置顶</span></Show>
                            </div>
                          </div>
                          <span class="dashboard-session-mode" data-mode={item.mode}>{definition.label}</span>
                          <span class="dashboard-session-updated">
                            <Show when={item.updated || item.created} fallback="—">{(date) =>
                              <time dateTime={sessionTime(date()) ? new Date(date().replace(' ', 'T')).toISOString() : undefined}>{sessionTime(date()) || '—'}</time>
                            }</Show>
                          </span>
                          <div class="dashboard-session-controls">
                            <button type="button" class="star" classList={{ 'is-pinned': Boolean(item.pinned) }}
                              aria-label={'收藏置顶 ' + title()} aria-pressed={Boolean(item.pinned)} disabled={updating()}
                              title={item.pinned ? '取消置顶' : '收藏置顶'}
                              onClick={() => void pin(item)}>
                              <Icon name={item.pinned ? 'star-fill' : 'star'} />
                            </button>
                            <A class="dashboard-open-session" href={workspacePath(item.id)} aria-label={`打开 ${title()}`}>打开</A>
                            <button class="dashboard-session-menu" type="button" aria-label={`更多操作 ${title()}`} aria-expanded={expanded() === item.id}
                              disabled={updating()} onClick={() => {
                                setExpanded(expanded() === item.id ? '' : item.id)
                                setEditing(false)
                                setActionError('')
                              }}>
                              <Icon name="more" />
                            </button>
                          </div>
                        </div>
                        <Show when={expanded() === item.id}>
                          <Show when={editing()} fallback={
                            <div class="dashboard-session-actions">
                              <button class="btn ghost" type="button" disabled={updating()} onClick={() => { setDraftName(item.name || ''); setEditing(true) }}>
                                <Icon name="pencil" />重命名
                              </button>
                              <button class="btn ghost" type="button" disabled={updating()} aria-haspopup="dialog" onClick={dialogTrigger(() => setSharingId(item.id))}>
                                <Icon name="share" />分享
                              </button>
                              <button class="btn ghost" type="button" disabled={updating()} onClick={() => void exportSession(item)}>
                                <Icon name="download" />{updating() ? '处理中…' : '导出'}
                              </button>
                              <button class="btn ghost dashboard-delete" type="button" disabled={updating()} aria-haspopup="dialog" onClick={dialogTrigger(() => deletion.ask({
                                title: '删除云端会话？',
                                description: `删除「${title()}」后，5 秒内可以撤销。`,
                                action: '确认删除',
                                onConfirm: () => { deferDelete(item.id, item.mode); showPage(currentPage()) },
                              }))}>
                                <Icon name="trash" />删除
                              </button>
                            </div>
                          }>
                            <form class="dashboard-session-actions" onSubmit={(event) => void rename(event, item)}>
                              <input aria-label="新会话名称" value={draftName()} maxlength={80} disabled={updating()}
                                ref={el => queueMicrotask(() => el.select())}
                                onKeyDown={e => { if (e.key === 'Escape') { setEditing(false); setActionError('') } }}
                                onInput={(event) => setDraftName(event.currentTarget.value)} />
                              <button class="btn" type="submit" disabled={updating() || !draftName().trim()}>保存</button>
                              <button class="btn ghost" type="button" disabled={updating()} onClick={() => { setEditing(false); setActionError('') }}>取消</button>
                            </form>
                          </Show>
                        </Show>
                      </li>
                    )
                  }}</For>
                </ul>
                <Show when={pageCount() > 1}>
                  <nav class="dashboard-pagination" aria-label="历史会话分页">
                    <span>第 {currentPage() + 1} / {pageCount()} 页</span>
                    <button class="btn ghost" type="button" disabled={currentPage() === 0} onClick={() => showPage(currentPage() - 1)}>上一页</button>
                    <button class="btn ghost" type="button" disabled={currentPage() + 1 >= pageCount()} onClick={() => showPage(currentPage() + 1)}>下一页</button>
                  </nav>
                </Show>
              </Show>
            </Show>
          </Show>
        </section>

        <details class="dashboard-totals">
          <summary>
            <Icon name="chart-line" /><span>用量概况</span>
            <small>{usageError() ? '读取失败，展开重试' : summary()?.monthlyRequests != null ? '本月 ' + countFormat.format(summary()!.monthlyRequests) + ' 次 AI 请求' : ''}</small>
            <Icon name="caret-down" />
          </summary>
          <section class="dashboard-metrics" aria-label="用量概况">
            <For each={metrics}>{(metric) => (
              <article class="dashboard-panel dashboard-metric">
                <header>
                  <span class="dashboard-metric-icon"><Icon name={metric.icon} /></span>
                  <h2>{metric.label}</h2>
                </header>
                <div class="dashboard-metric-value">
                  <strong>{metric.value()?.toLocaleString('zh-CN') ?? '—'}</strong>
                  <Show when={metric.label === '本月 AI 用量'}>
                    <Show when={summary()?.monthlyQuota}>{limit => <>
                      <span class="metric-quota"> / {limit()} 次</span>
                      <progress aria-label="月度用量" max={limit()} value={summary()?.monthlyRequests ?? 0} />
                    </>}</Show>
                    <Show when={summary()?.quotaResetAt}>{resetAt =>
                      <small class="metric-reset">重置日期：{resetAt().slice(0, 10)}</small>
                    }</Show>
                  </Show>
                  <p>{metric.description}</p>
                </div>
              </article>
            )}</For>
          </section>

          <section class="dashboard-panel dashboard-usage" aria-labelledby="dashboard-usage">
            <h2 id="dashboard-usage">近 7 天请求</h2>
            <p class="dashboard-caption">按北京时间统计模型请求次数</p>
            <Show when={summary()} fallback={
              <div class="dashboard-empty dashboard-trend-state">
                <Show when={usageError()} fallback={
                  <div class="dashboard-skeleton-bars" role="status" aria-label="正在读取用量">
                    <span /><span /><span /><span /><span /><span /><span />
                  </div>
                }>
                  <p role="alert">{usageError()}</p>
                  <button class="btn ghost" type="button" onClick={() => void loadUsage()}>
                    <Icon name="refresh" />重试用量
                  </button>
                </Show>
              </div>
            }>
              {(usage) => <UsageTrend usage={usage()} />}
            </Show>
          </section>
        </details>

        <Show when={sharingId()}>{id => <Share id={id()} close={() => setSharingId('')} />}</Show>
        {deletion.dialog}
        <dialog class="dashboard-dialog" ref={createDialog} aria-labelledby="create-session-title" onCancel={(event) => {
          if (creating()) event.preventDefault()
        }}>
          <h2 id="create-session-title">新建会话</h2>
          <p class="dashboard-caption">选择数学模块，打开一块新的画板。</p>
          <form class="stack-form" onSubmit={(event) => void createSession(event)}>
            <label>数学模块
              <select value={createMode()} disabled={creating()} onChange={(event) => {
                const next = event.currentTarget.value
                if (isCalculatorMode(next)) setCreateMode(next)
              }}>
                <For each={modeList}>{(item) => <option value={item.id}>{item.fullLabel}</option>}</For>
              </select>
            </label>
            <label>会话名称（可选）
              <input value={name()} maxlength={80} placeholder="留空则根据首条消息自动命名" disabled={creating()} onInput={(event) => setName(event.currentTarget.value)} />
            </label>
            <Show when={createError()}><p class="banner" role="alert">{createError()}</p></Show>
            <div class="dashboard-dialog-actions">
              <button class="btn ghost" type="button" disabled={creating()} onClick={() => createDialog.close()}>取消</button>
              <button class="btn" type="submit" disabled={creating()}>{creating() ? '正在创建…' : '创建会话'}</button>
            </div>
          </form>
        </dialog>
      </main>
    </SitePage>
  )
}
