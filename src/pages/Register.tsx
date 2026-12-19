import { AuthField, validateFields } from '../AuthField'
import { A, useSearchParams } from '@solidjs/router'
import { createSignal, onCleanup } from 'solid-js'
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
  const [wait, setWait] = createSignal(0)
  const [busy, setBusy] = createSignal(false)
  let timer: number | undefined
  onCleanup(() => window.clearInterval(timer))

  function startWait(seconds: number) {
    window.clearInterval(timer)
    setWait(seconds)
    timer = window.setInterval(() => {
      setWait((value) => {
        if (value <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return value - 1
      })
    }, 1000)
  }

  async function sendCode() {
    setError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email().trim())) {
      document.getElementById('auth-email')?.focus()
      document.getElementById('auth-email')?.blur()
      return
    }
    try {
      await postAuth('/api/auth/request-code', { email: email().trim().toLowerCase(), purpose: 'register' })
      startWait(60)
    } catch (reason) {
      const retry = retryAfterOf(reason)
      if (retry) startWait(retry)
      setError(readableError(reason, '验证码发送失败'))
    }
  }

  async function submit(event: Event) {
    event.preventDefault()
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
    <AuthLayout showcase title="创建账户" description="验证邮箱后进入个人工作台。" alternate={{ href: params.redirect ? `/login?redirect=${encodeURIComponent(safeRedirect(params.redirect))}` : '/login', label: '登录', prompt: '已有账户？' }}>
      <form noValidate class="stack-form" onSubmit={(event) => void submit(event)}>
        <AuthField field="name" label="昵称" value={name()} change={setName} submitted={submitted()} />
        <AuthField field="email" label="邮箱" value={email()} change={setEmail} submitted={submitted()} />
        <AuthField field="code" label="验证码" value={code()} change={setCode} submitted={submitted()}>
          <button class="btn ghost" type="button" disabled={wait() > 0} onClick={() => void sendCode()}>
            {wait() > 0 ? `${wait()} 秒后重发` : '发送验证码'}
          </button>
        </AuthField>
        <AuthField field="password" label="密码" value={password()} change={setPassword} showStrength submitted={submitted()} />
        <AuthField field="confirm" label="确认密码" value={passwordConfirm()} change={setPasswordConfirm} submitted={submitted()} password={password()} />
        <label class="check">
          <input type="checkbox" checked={agree()} onChange={(event) => setAgree(event.currentTarget.checked)} />
          <span>我已阅读并同意 <A href="/terms">用户协议</A> 与 <A href="/privacy">隐私政策</A></span>
        </label>
        <button class="btn" type="submit" disabled={busy()}>{busy() ? '注册中…' : '注册'}</button>
        {error() ? <p class="banner" role="alert">{error()}</p> : null}
      </form>
    </AuthLayout>
  )
}
