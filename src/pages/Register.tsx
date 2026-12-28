import { AuthField, createCodeCooldown, validateFields } from '../AuthField'
import { A, useSearchParams } from '@solidjs/router'
import { createSignal, onCleanup } from 'solid-js'
import { Icon } from '../Icon'
import { AuthLayout } from '../AuthLayout'
import { postAuth, readableError, retryAfterOf, safeRedirect } from '../api'
import { startAuthSession } from '../pb'

export function Register() {
  const [params] = useSearchParams()
  const [name, setName] = createSignal('')
  const [email, setEmail] = createSignal('')
  const [code, setCode] = createSignal('')
  const [password, setPassword] = createSignal('')
  const [passwordConfirm, setPasswordConfirm] = createSignal('')
  const [agree, setAgree] = createSignal(false)
  const [submitted, setSubmitted] = createSignal(false)
  const [error, setError] = createSignal('')
  const [sending, setSending] = createSignal(false)
  const [sentTo, setSentTo] = createSignal('')
  const [checkEmail, setCheckEmail] = createSignal(false)
  const { wait, startWait } = createCodeCooldown()
  const [busy, setBusy] = createSignal(false)
  let disposed = false
  onCleanup(() => { disposed = true })

  async function sendCode() {
    if (sending() || wait() || busy()) return
    setError('')
    setCheckEmail(true)
    const field = document.querySelector<HTMLInputElement>('#auth-email')
    if (field?.getAttribute('aria-invalid') === 'true') {
      field.focus()
      return
    }
    setSending(true)
    try {
      await postAuth('/api/auth/request-code', { email: email().trim().toLowerCase(), purpose: 'register' })
      if (disposed) return
      startWait(60)
      setSentTo(email())
      document.getElementById('auth-code')?.focus()
    } catch (reason) {
      const retry = retryAfterOf(reason)
      if (retry) startWait(retry)
      setError(readableError(reason, '验证码发送失败'))
    } finally {
      setSending(false)
    }
  }

  async function submit(event: Event) {
    event.preventDefault()
    if (busy() || sending()) return
    setError('')
    if (!validateFields(event, setSubmitted)) return
    if (!agree()) {
      setError('请先阅读并同意用户协议与隐私政策')
      return
    }
    setBusy(true)
    try {
      const data = await postAuth('/api/auth/register', {
        name: name().trim(),
        email: email().trim().toLowerCase(),
        code: code().trim(),
        password: password(),
        passwordConfirm: passwordConfirm(),
      })
      startAuthSession(String(data.token || ''), data.record as never)
    } catch (reason) {
      setError(readableError(reason, '注册失败'))
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="创建账户" description="验证邮箱后进入个人工作台。" alternate={{ href: params.redirect ? `/login?redirect=${encodeURIComponent(safeRedirect(params.redirect))}` : '/login', label: '登录', prompt: '已有账户？' }}>
      <form noValidate class="stack-form" onSubmit={(event) => void submit(event)}>
        <AuthField field="name" label="昵称" value={name()} change={setName} submitted={submitted()} />
        <AuthField field="email" readOnly={sending() || busy()} label="邮箱" value={email()} change={setEmail} submitted={submitted() || checkEmail()} />
        <AuthField field="code" label="验证码" value={code()} change={setCode} submitted={submitted()}>
          <button class="btn ghost" type="button" disabled={sending() || busy() || wait() > 0} onClick={() => void sendCode()}>
            {wait() > 0 ? `${wait()} 秒后重发` : sending() ? '发送中…' : '发送验证码'}
          </button>
        </AuthField>
        {sentTo() && sentTo() === email() && <small class="code-sent" role="status">验证码已发送，请查收邮件。</small>}
        <AuthField field="password" label="密码" value={password()} change={setPassword} showStrength submitted={submitted()} />
        <AuthField field="confirm" label="确认密码" value={passwordConfirm()} change={setPasswordConfirm} submitted={submitted()} password={password()} />
        <label class="check">
          <input type="checkbox" checked={agree()} onChange={(event) => setAgree(event.currentTarget.checked)} />
          <span>我已阅读并同意 <A href="/terms" target="_blank" rel="noopener noreferrer">用户协议</A> 与 <A href="/privacy" target="_blank" rel="noopener noreferrer">隐私政策</A></span>
        </label>
        <button class="btn" type="submit" disabled={busy() || sending()}>{busy() ? '注册中…' : '注册'} <Icon name="arrow-right" /></button>
        {error() ? <p class="banner" role="alert">{error()}</p> : null}
      </form>
    </AuthLayout>
  )
}
