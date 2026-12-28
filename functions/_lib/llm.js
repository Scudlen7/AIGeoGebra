import { gatewayModels, publicModels, resolveModel, resolveTitleModel, statusBody } from './models.js'
import { recordUsage, verifyUser } from './usage.js'

export function envOf(context) {
  if (context?.env && typeof context.env === 'object') return context.env
  if (typeof process !== 'undefined' && process.env) return process.env
  return {}
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export function statusResponse(env) {
  return json(statusBody(env))
}

export function configResponse(env) {
  return json({ pbUrl: String(env.PB_URL || '').trim() })
}

export function modelsResponse(env) {
  return json(publicModels(env))
}

export function gatewayResponse(env) {
  return json({ items: gatewayModels(env) })
}

function scrub(text) {
  return String(text || '')
    .replace(/Bearer\s+[^\s"'<>]+/gi, 'Bearer ***')
    .replace(/sk-ant-[A-Za-z0-9_-]+/g, 'sk-ant-***')
    .replace(/sk-[A-Za-z0-9_-]+/g, 'sk-***')
    .replace(/AIza[A-Za-z0-9_-]+/g, 'AIza***')
}

export async function testModel(request, env) {
  if (request.method !== 'POST') return json({ ok: false, latencyMs: 0, error: '只支持 POST' }, 405)
  let body = {}
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, latencyMs: 0, error: '请求格式不正确' }, 400)
  }
  const model = resolveModel(env, String(body?.id || ''))
  if (!model || model.id !== String(body?.id || '')) return json({ ok: false, latencyMs: 0, error: '模型不存在' }, 404)
  const started = Date.now()
  try {
    const response = await fetch(`${model.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${model.apiKey}`,
      },
      body: JSON.stringify({
        model: model.id,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
        stream: false,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
    const latencyMs = Date.now() - started
    if (!response.ok) {
      const detail = scrub(await response.text()).slice(0, 180)
      return json({ ok: false, latencyMs, error: detail || '连接失败' })
    }
    await response.arrayBuffer()
    return json({ ok: true, latencyMs })
  } catch (reason) {
    return json({ ok: false, latencyMs: Date.now() - started, error: scrub(reason instanceof Error ? reason.message : '连接失败') })
  }
}

const modeLabels = {
  geometry: '几何',
  '3d': '3D 几何',
  probability: '概率',
  scientific: '科学计算',
  graphing: '函数绘图',
  cas: '符号计算',
}

function cleanGeneratedTitle(raw) {
  const firstLine = String(raw || '').split(/\r?\n/).map((line) => line.trim()).find(Boolean) || ''
  return firstLine
    .replace(/^(?:标题|会话标题|题目)\s*[:：]\s*/, '')
    .replace(/^["'“”‘’《》【】\[\]`*\s]+|["'“”‘’《》【】\[\]`*。，、！？.!?\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 40)
    .trim()
}

export async function generateSessionTitle(request, env) {
  if (request.method !== 'POST') return json({ error: '只支持 POST' }, 405)
  const user = await verifyUser(env, request.headers.get('x-pb-token'))
  if (!user) return json({ error: '请先登录' }, 401)
  const model = resolveTitleModel(env)
  if (!model) return json({ error: '平台标题模型未配置' }, 503)
  let body = {}
  try {
    body = await request.json()
  } catch {
    return json({ error: '请求格式不正确' }, 400)
  }
  const prompt = String(body.prompt || '').trim().slice(0, 800)
  const reply = String(body.reply || '').trim().slice(0, 600)
  const mode = modeLabels[String(body.mode || '')] || '数学'
  if (!prompt) return json({ error: '缺少对话内容' }, 400)

  const payload = {
    model: model.id,
    stream: false,
    temperature: 0.2,
    max_tokens: 40,
    messages: [
      {
        role: 'system',
        content: '你是数学会话标题助手。根据用户的首轮提问和助手回答，提炼一个简洁准确的中文会话标题（4到14个字）。不要加引号、书名号、序号、句号或“标题：”前缀，只输出标题本身。',
      },
      {
        role: 'user',
        content: `模块：${mode}\n提问：${prompt}${reply ? `\n回答摘要：${reply}` : ''}`,
      },
    ],
  }
  if (/(?:deepseek-(?:flash|reasoner|v\d)|ecnu-(?:max|plus))/i.test(model.id)) {
    payload.thinking = { type: 'disabled' }
  }

  let response
  try {
    response = await fetch(`${model.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${model.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: request.signal ?? AbortSignal.timeout(15000),
      redirect: 'error',
    })
  } catch (reason) {
    return json({ error: '标题生成失败', detail: scrub(reason instanceof Error ? reason.message : String(reason)) }, 502)
  }

  const rawText = await response.text()
  if (!response.ok) return json({ error: '标题生成失败' }, 502)
  let data = null
  try { data = JSON.parse(rawText) } catch { data = null }
  const usage = readUsage(rawText, true)
  await recordUsage(env, {
    owner: user.id,
    model: model.id,
    gateway: model.gateway,
    tokensKnown: Boolean(usage),
    promptTokens: usage?.prompt || 0,
    completionTokens: usage?.completion || 0,
  })
  const title = cleanGeneratedTitle(data?.choices?.[0]?.message?.content)
  if (!title) return json({ error: '未生成有效标题' }, 502)
  return json({ title })
}

function readUsage(line, jsonResponse = false) {
  const trimmed = line.trim()
  if (!jsonResponse && !trimmed.startsWith('data:')) return null
  const payload = jsonResponse ? trimmed : trimmed.slice(5).trim()
  if (!payload || payload === '[DONE]') return null
  try {
    const jsonBody = JSON.parse(payload)
    const usage = jsonBody.usage ?? jsonBody.message?.usage
    if (!usage) return null
    const found = {}
    if (usage.prompt_tokens != null) found.prompt = Number(usage.prompt_tokens) || 0
    else if (usage.input_tokens != null) {
      found.prompt = (Number(usage.input_tokens) || 0)
        + (Number(usage.cache_read_input_tokens) || 0)
        + (Number(usage.cache_creation_input_tokens) || 0)
    }
    const output = usage.completion_tokens ?? usage.output_tokens
    if (output != null) found.completion = Number(output) || 0
    return Object.keys(found).length ? found : null
  } catch {
    return null
  }
}

function prepareBody(raw, modelId) {
  try {
    const jsonBody = JSON.parse(raw || '{}')
    jsonBody.model = modelId
    if (jsonBody.stream) {
      jsonBody.stream_options = { ...(jsonBody.stream_options || {}), include_usage: true }
    }
    return JSON.stringify(jsonBody)
  } catch {
    return raw
  }
}

function mergeUsage(current, found) {
  if (!found) return current
  const next = { ...(current || {}) }
  if (found.prompt != null && (found.prompt > 0 || next.prompt == null)) {
    next.prompt = found.prompt
  }
  if (found.completion != null && (found.completion > 0 || next.completion == null)) {
    next.completion = Math.max(next.completion || 0, found.completion)
  }
  return Object.keys(next).length ? next : current
}

const MAX_PROXY_BODY_BYTES = 12 * 1024 * 1024

async function readBodyWithLimit(request, limit) {
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > limit) return { tooLarge: true, text: '' }
  if (!request.body) return { tooLarge: false, text: '' }
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) {
        await reader.cancel()
        return { tooLarge: true, text: '' }
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    return { tooLarge: false, text }
  } finally {
    reader.releaseLock()
  }
}

export const MAX_REQUEST_IMAGES = 6

export function validImages(messages) {
  if (!Array.isArray(messages)) return messages === undefined
  let count = 0
  for (const message of messages) {
    if (!Array.isArray(message?.content)) continue
    for (const part of message.content) {
      if (part?.type !== 'image_url' && part?.type !== 'image') continue
      if (message.role !== 'user' || ++count > MAX_REQUEST_IMAGES) return false
      const url = part.type === 'image_url' ? part.image_url?.url
        : part.source?.type === 'base64' && part.source.media_type === 'image/jpeg'
          ? 'data:image/jpeg;base64,' + part.source.data : ''
      if (typeof url !== 'string' || url.length > 1600023 || (url.length - 23) % 4 ||
          !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(url)) return false
    }
  }
  return true
}

export async function proxyLlm(request, env) {
  const url = new URL(request.url)
  if (request.method !== 'POST' || url.pathname !== '/llm/chat/completions' || url.search) {
    return json({ error: '模型接口不存在' }, 404)
  }
  if (env.LLM_ENABLE_PLATFORM_MODELS !== 'true') return json({ error: '平台试用模型未启用' }, 503)
  const { tooLarge, text: rawBody } = await readBodyWithLimit(request, MAX_PROXY_BODY_BYTES)
  if (tooLarge) return json({ error: '请求体过大（上限 12 MB）' }, 413)
  let requested = ''
  try {
    const body = JSON.parse(rawBody || '{}')
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: '请求格式不正确' }, 400)
    if (!validImages(body.messages)) return json({ error: '单轮最多支持 6 张不超过 1.2 MB 的 JPEG 图片' }, 400)
    requested = String(body.model || '')
  } catch {
    return json({ error: '请求格式不正确' }, 400)
  }
  const model = resolveModel(env, requested)
  if (!model) return json({ error: '平台模型未配置或不存在' }, requested ? 404 : 503)
  const headers = new Headers({
    'content-type': 'application/json',
    authorization: `Bearer ${model.apiKey}`,
  })
  const user = await verifyUser(env, request.headers.get('x-pb-token'))
  let response
  try {
    response = await fetch(`${model.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers,
      body: prepareBody(rawBody, model.id),
      signal: request.signal,
      redirect: 'error',
    })
  } catch (reason) {
    return json({ error: 'LLM 请求失败', detail: scrub(reason instanceof Error ? reason.message : String(reason)) }, 502)
  }
  return forwardModelResponse(response, env, user && { owner: user.id, model: model.id, gateway: model.gateway })
}

export async function forwardModelResponse(upstreamResponse, env, event) {
  const track = Boolean(event) && upstreamResponse.ok
  const responseHeaders = new Headers(upstreamResponse.headers)
  responseHeaders.set('cache-control', 'no-store')
  responseHeaders.set('x-accel-buffering', 'no')
  responseHeaders.delete('content-length')
  responseHeaders.delete('content-encoding')

  if (!upstreamResponse.body) {
    if (track) {
      await recordUsage(env, {
        ...event,
        tokensKnown: false,
        promptTokens: 0,
        completionTokens: 0,
      })
    }
    return new Response(null, { status: upstreamResponse.status, headers: responseHeaders })
  }

  const reader = upstreamResponse.body.getReader()
  const decoder = new TextDecoder()
  const jsonResponse = (upstreamResponse.headers.get('content-type') || '').includes('application/json')
  let pending = ''
  let usage = null
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (done) {
          pending += decoder.decode()
          if (pending) {
            const found = readUsage(pending, jsonResponse)
            if (found) usage = mergeUsage(usage, found)
          }
          controller.close()
          if (track) {
            await recordUsage(env, {
              ...event,
              tokensKnown: Boolean(usage),
              promptTokens: usage?.prompt || 0,
              completionTokens: usage?.completion || 0,
            })
          }
          return
        }
        pending += decoder.decode(value, { stream: true })
        if (!jsonResponse) {
          const lines = pending.split('\n')
          pending = lines.pop() || ''
          for (const line of lines) {
            const found = readUsage(line)
            if (found) usage = mergeUsage(usage, found)
          }
        }
        controller.enqueue(value)
      } catch (reason) {
        controller.error(reason)
      }
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })

  return new Response(stream, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  })
}
