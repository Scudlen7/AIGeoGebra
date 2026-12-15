import type { PublicModel } from './api'
import { authToken } from './pb'

export type ProviderProtocol = 'openai' | 'anthropic'
export type ProviderModel = { id: string; label: string }
export type PersonalConnection = { providerId: string; protocol: ProviderProtocol; modelId: string }
export type ModelProvider = {
  id: string
  name: string
  baseUrl: string
  protocol: ProviderProtocol
  models: ProviderModel[]
}
export type ProviderDraft = Omit<ModelProvider, 'id'> & { apiKey: string }

export type ProviderPreset = Pick<ModelProvider, 'name' | 'baseUrl' | 'protocol'> & {
  group: '国内官方' | '海外与聚合' | '高校专属'
}

export const providerPresetGroups: ReadonlyArray<ProviderPreset['group']> = ['国内官方', '海外与聚合', '高校专属']

export const providerPresets: ReadonlyArray<ProviderPreset> = [
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', protocol: 'openai', group: '国内官方' },
  { name: 'Kimi（月之暗面）', baseUrl: 'https://api.moonshot.cn/v1', protocol: 'openai', group: '国内官方' },
  { name: '阿里云百炼（通义千问）', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', protocol: 'openai', group: '国内官方' },
  { name: '智谱 BigModel（GLM）', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', protocol: 'openai', group: '国内官方' },
  { name: '火山方舟（豆包）', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', protocol: 'openai', group: '国内官方' },
  { name: '硅基流动（SiliconFlow）', baseUrl: 'https://api.siliconflow.cn/v1', protocol: 'openai', group: '国内官方' },
  { name: '腾讯混元（TokenHub）', baseUrl: 'https://tokenhub.tencentmaas.com/v1', protocol: 'openai', group: '国内官方' },
  { name: 'MiniMax', baseUrl: 'https://api.minimaxi.com/v1', protocol: 'openai', group: '国内官方' },
  { name: '百度千帆（ModelBuilder）', baseUrl: 'https://qianfan.baidubce.com/v2', protocol: 'openai', group: '国内官方' },
  { name: '阶跃星辰（StepFun）', baseUrl: 'https://api.stepfun.com/v1', protocol: 'openai', group: '国内官方' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'Claude（Anthropic）', baseUrl: 'https://api.anthropic.com/v1', protocol: 'anthropic', group: '海外与聚合' },
  { name: 'Gemini（Google AI Studio）', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', protocol: 'openai', group: '海外与聚合' },
  { name: 'xAI（Grok）', baseUrl: 'https://api.x.ai/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'Mistral AI', baseUrl: 'https://api.mistral.ai/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'Fireworks AI', baseUrl: 'https://api.fireworks.ai/inference/v1', protocol: 'openai', group: '海外与聚合' },
  { name: 'ECNU', baseUrl: 'https://chat.ecnu.edu.cn/open/api/v1', protocol: 'openai', group: '高校专属' },
]

export function personalModels(providers: ModelProvider[]): PublicModel[] {
  return providers.flatMap((provider) => provider.models.map((model) => ({
    id: `personal:${provider.id}:${model.id}`,
    label: `${model.label} · ${provider.name}`,
    modelLabel: model.label,
    providerName: provider.name,
    gateway: false,
    connection: { providerId: provider.id, protocol: provider.protocol, modelId: model.id },
  })))
}

export function preferredModel(models: PublicModel[], saved: unknown) {
  return models.find((item) => item.id === saved)
    ?? (models.some((item) => item.connection) || (typeof saved === 'string' && saved.startsWith('personal:')) ? undefined : models[0])
}

async function providerRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/providers' + path, {
    method,
    headers: { 'X-PB-Token': authToken(), 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new Error(data?.error || '个人供应商服务暂不可用')
  return data as T
}

export async function fetchProviders() {
  const items = await providerRequest<ModelProvider[]>('')
  if (!Array.isArray(items)) throw new Error('无法读取个人供应商列表')
  return items
}
export const discoverModels = (draft: Pick<ProviderDraft, 'apiKey' | 'baseUrl' | 'protocol'> & { id?: string }) =>
  providerRequest<ProviderModel[]>('/discover', 'POST', draft)
export const saveProvider = (draft: ProviderDraft, id?: string) =>
  providerRequest<ModelProvider>(id ? '/' + id : '', id ? 'PUT' : 'POST', draft)
export const removeProvider = (id: string) => providerRequest('/' + id, 'DELETE')
export const testPersonalModel = (connection: PersonalConnection) =>
  providerRequest<{ ok: boolean; latencyMs: number; error?: string }>('/' + connection.providerId + '/test', 'POST', { model: connection.modelId })
