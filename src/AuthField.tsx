import { createSignal, Show, type JSX } from 'solid-js'

const hints = {
  name: '昵称至少 2 个字符',
  email: '',
  code: '验证码为 4 位数字，10 分钟内有效，60 秒后可重发',
  password: '密码至少 8 位',
  confirm: '',
}

export function AuthField(props: {
  field: keyof typeof hints
  label: string
  value: string
  change: (value: string) => void
  password?: string
  login?: boolean
  submitted: boolean
  children?: JSX.Element
}) {
  const [touched, setTouched] = createSignal(false)
  const [visible, setVisible] = createSignal(false)
  const key = props.field
  const secret = key === 'password' || key === 'confirm'
  const id = 'auth-' + key
  const error = () => {
    if (!props.submitted && !touched()) return ''
    const text = props.value.trim()
    if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return '请输入正确的邮箱地址'
    if (key === 'code' && !/^\d{4}$/.test(text)) return '请输入 4 位验证码'
    if (key === 'confirm' && (!props.value || props.value !== props.password)) return '两次输入的密码不一致'
    if ((key === 'name' && [...text].length < 2) || (key === 'password' && props.value.length < 8)) return hints[key]
    return ''
  }
  return <div class="form-field">
    <label for={id}>{props.label}</label>
    <div class="code-row">
      <input id={id} type={secret && !visible() ? 'password' : key === 'email' ? 'email' : 'text'}
        autocomplete={secret ? props.login ? 'current-password' : 'new-password' : key === 'code' ? 'one-time-code' : key === 'name' ? 'nickname' : 'username'}
        inputMode={key === 'code' ? 'numeric' : undefined} maxlength={key === 'code' ? 4 : undefined}
        value={props.value} onInput={event => props.change(event.currentTarget.value)}
        onBlur={() => setTouched(true)} aria-invalid={!!error()} aria-describedby={id + '-hint'} />
      <Show when={secret}>
        <button type="button" class="icon-btn" aria-label={(visible() ? '隐藏' : '显示') + props.label} onClick={() => setVisible(!visible())}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
            <Show when={visible()}><path d="M3 3L21 21"/></Show>
          </svg>
        </button>
      </Show>
      {props.children}
    </div>
    <small id={id + '-hint'} classList={{ invalid: !!error() }} aria-live="polite">{error() || hints[key]}</small>
  </div>
}

export function validateFields(event: Event, submit: (value: boolean) => void) {
  submit(true)
  const first = (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>('input[aria-invalid=true]')
  first?.focus()
  return !first
}
