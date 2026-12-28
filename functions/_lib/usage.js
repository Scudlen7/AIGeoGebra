const cache = { token: '', exp: 0, base: '', email: '' }
const inFlight = new Map()

function pbUrl(env) {
  return String(env.PB_URL || '').trim().replace(/\/$/, '')
}

function invalidateToken(base, email) {
  if (cache.base === base && cache.email === email) {
    cache.token = ''
    cache.exp = 0
  }
}

export async function superuserToken(env) {
  const base = pbUrl(env)
  const email = String(env.PB_SUPERUSER_EMAIL || '').trim()
  const password = String(env.PB_SUPERUSER_PASSWORD || '').trim()
  if (cache.base === base && cache.email === email && cache.token && cache.exp > Date.now() + 60_000) return cache.token
  if (!base || !email || !password) return ''
  const key = `${base}|${email}`
  const existing = inFlight.get(key)
  if (existing) return existing
  const promise = (async () => {
    try {
      const response = await fetch(`${base}/api/collections/_superusers/auth-with-password`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identity: email, password }),
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) {
        invalidateToken(base, email)
        return ''
      }
      const data = await response.json()
      cache.base = base
      cache.email = email
      cache.token = String(data.token || '')
      cache.exp = Date.now() + 6 * 60 * 60 * 1000
      return cache.token
    } finally {
      inFlight.delete(key)
    }
  })()
  inFlight.set(key, promise)
  return promise
}

async function fetchWithSuperuserRetry(env, path, body) {
  const base = pbUrl(env)
  const email = String(env.PB_SUPERUSER_EMAIL || '').trim()
  if (!base) return null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const superToken = await superuserToken(env)
    if (!superToken) return null
    const response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: superToken,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    })
    if (response.status === 401 && attempt === 0) {
      invalidateToken(base, email)
      continue
    }
    return response
  }
  return null
}

export async function verifyUser(env, token) {
  const userToken = String(token || '').trim()
  if (!userToken) return null
  try {
    const response = await fetchWithSuperuserRetry(env, '/api/internal/verify-auth', { token: userToken })
    if (!response?.ok) return null
    const data = await response.json()
    if (!data.valid || !data.id) return null
    return { id: String(data.id) }
  } catch {
    return null
  }
}

export async function recordUsage(env, event) {
  if (!event?.owner) return false
  try {
    const response = await fetchWithSuperuserRetry(env, '/api/collections/usage_events/records', {
      owner: event.owner,
      model: event.model,
      gateway: Boolean(event.gateway),
      tokensKnown: Boolean(event.tokensKnown),
      promptTokens: Number(event.promptTokens) || 0,
      completionTokens: Number(event.completionTokens) || 0,
    })
    if (!response) return false
    if (!response.ok) console.warn('usage_write_failed', response.status)
    return response.ok
  } catch {
    console.warn('usage_write_failed', 'network')
    return false
  }
}
