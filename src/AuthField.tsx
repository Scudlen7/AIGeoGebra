import { createSignal, onCleanup, Show, type JSX } from 'solid-js'
import { Icon } from './Icon'

const placeholders = {
  name: '至少 2 个字符',
  email: '请输入邮箱地址',
  code: '4 位数字',
  password: '至少 8 位',
  confirm: '再次输入密码',
}

const hints = {
  name: '昵称至少 2 个字符',
  email: '',
  code: '验证码为 4 位数字，10 分钟内有效，60 秒后可重发',
  password: '密码至少 8 位',
  confirm: '',
}

export function createCodeCooldown() {
  const [wait, setWait] = createSignal(0)
  let timer: number | undefined
  let disposed = false
  onCleanup(() => { disposed = true; window.clearInterval(timer) })

  function startWait(seconds: number) {
    if (disposed) return
    window.clearInterval(timer)
    const end = Date.now() + seconds * 1000
    setWait(seconds)
    timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setWait(left)
      if (!left) window.clearInterval(timer)
    }, 1000)
  }
  return { wait, startWait }
}

function passwordStrength(value: string) {
  if (!value) return null
  let score = 0
  if (value.length >= 8) score += 1
  if (value.length >= 12) score += 1
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1
  else if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 0.5
  if (score >= 3.5) return { level: 'strong', label: '强', width: '100%' }
  if (score >= 2) return { level: 'medium', label: '中', width: '66%' }
  return { level: 'weak', label: '弱', width: '33%' }
}

export function AuthField(props: {
  field: keyof typeof hints
  label: string
  value: string
  change: (value: string) => void
  password?: string
  login?: boolean
  action?: JSX.Element
  readOnly?: boolean
  showStrength?: boolean
  submitted: boolean
  children?: JSX.Element
}) {
  const [touched, setTouched] = createSignal(false)
  const [visible, setVisible] = createSignal(false)
  const key = props.field
  const secret = key === 'password' || key === 'confirm'
  const id = 'auth-' + key
  const strength = () => props.showStrength && key === 'password' ? passwordStrength(props.value) : null
  const error = () => {
    if (!props.submitted && !(touched() && props.value.length > 0)) return ''
    const text = props.value.trim()
    if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return '请输入正确的邮箱地址'
    if (key === 'code' && !/^\d{4}$/.test(text)) return '请输入 4 位验证码'
    if (key === 'confirm' && !props.value) return '请再次输入密码'
    if (key === 'confirm' && props.value !== props.password) return '两次输入的密码不一致'
    if ((key === 'name' && [...text].length < 2) || (key === 'password' && props.value.length < 8)) return hints[key]
    return ''
  }
  return (
    <div class="form-field">
      <div class="field-label"><label for={id}>{props.label}</label>{props.action}</div>
      <div class="code-row" classList={{ secret }}>
        <input id={id} name={key} required readOnly={props.readOnly} placeholder={props.login ? '请输入密码' : placeholders[key]} type={secret && !visible() ? 'password' : key === 'email' ? 'email' : 'text'}
          autocomplete={secret ? props.login ? 'current-password' : 'new-password' : key === 'code' ? 'one-time-code' : key === 'name' ? 'nickname' : 'username'}
          inputMode={key === 'code' ? 'numeric' : undefined} maxlength={key === 'code' ? 4 : undefined}
          value={props.value} onInput={event => props.change(event.currentTarget.value)}
          onBlur={() => setTouched(true)} aria-invalid={Boolean(error())} aria-describedby={id + '-hint'} />
        <Show when={secret}>
          <button type="button" class="icon-btn" aria-label={(visible() ? '隐藏' : '显示') + props.label} onClick={() => setVisible(!visible())}>
            <Icon name={visible() ? 'eye-off' : 'eye'} />
          </button>
        </Show>
        {props.children}
      </div>
      <Show when={strength()}>{meter => (
        <div class="strength-meter" data-level={meter().level} aria-label={`密码强度：${meter().label}`}>
          <div class="strength-track"><i style={{ width: meter().width }} /></div>
          <span>强度：{meter().label}</span>
        </div>
      )}</Show>
      <small id={id + '-hint'} classList={{ invalid: Boolean(error()) }} aria-live="polite">{error() || (key === 'code' ? hints.code : '')}</small>
    </div>
  )
}

export function validateFields(event: Event, submit: (value: boolean) => void) {
  submit(true)
  const form = event.currentTarget as HTMLElement
  // Also trigger validation on untouched empty required fields by checking after submit signal updates.
  const first = form.querySelector<HTMLInputElement>('input[aria-invalid=true]')
  first?.focus()
  return !first
}
