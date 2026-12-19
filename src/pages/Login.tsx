import { AuthField, validateFields } from '../AuthField'
import { A, useSearchParams } from '@solidjs/router'
import { createSignal } from 'solid-js'
import { AuthLayout } from '../AuthLayout'
import { readableError, safeRedirect } from '../api'
import { signInWithPassword } from '../pb'

export function Login() {
  const [params] = useSearchParams()
  const [email, setEmail] = createSignal('')
  const [password, setPassword] = createSignal('')
  const [submitted, setSubmitted] = createSignal(false)
  const [error, setError] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const authLink = (path: string) => params.redirect ? `${path}?redirect=${encodeURIComponent(safeRedirect(params.redirect))}` : path
  const description = () => {
    if (params.reason === 'expired') return '登录会话已到期，请重新登录以继续使用工作台。'
    if (params.reason === 'emailChanged') return '邮箱已更新，请用新邮箱重新登录。'
    return '登录后继续你的会话和画板。'
  }

  async function submit(event: Event) {
    event.preventDefault()
    setError('')
    if (!validateFields(event, setSubmitted)) return
    setBusy(true)
    try {
      await signInWithPassword(email().trim().toLowerCase(), password())
    } catch (reason) {
      setError(readableError(reason, '邮箱或密码不正确'))
      setBusy(false)
    }
  }

  return (
    <AuthLayout showcase title="欢迎回来" description={description()} alternate={{ href: authLink('/register'), label: '注册', prompt: '还没有账户？' }}>
      <form noValidate class="stack-form" onSubmit={(event) => void submit(event)}>
        <AuthField field="email" label="邮箱" value={email()} change={setEmail} submitted={submitted()} />
        <AuthField field="password" label="密码" value={password()} change={setPassword} submitted={submitted()} login />
        <small>登录最长保持 8 小时，闲置 30 分钟后需重新登录。</small>
        <p class="form-links"><A href="/try">先不登录，游客试用</A><A href={authLink('/forgot')}>忘记密码</A></p>
        <button class="btn" type="submit" disabled={busy()}>{busy() ? '登录中…' : '登录'}</button>
        {error() ? <p class="banner" role="alert">{error()}</p> : null}
      </form>
    </AuthLayout>
  )
}
