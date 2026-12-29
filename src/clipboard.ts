import { writeClipboard } from '@solid-primitives/clipboard'
import { toast } from './Toast'

export async function copyToClipboard(text: string) {
  try {
    await writeClipboard(text)
    return true
  } catch {
    toast('复制失败，请选中文字手动复制', 'error')
    return false
  }
}

export async function copyCodeBlock(event: MouseEvent) {
  const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-copy-code]') : null
  const code = target?.closest('.code-block')?.querySelector('pre code')?.textContent
  if (!target || !code || !await copyToClipboard(code)) return
  target.textContent = '已复制'
  window.setTimeout(() => { if (target.isConnected) target.textContent = '复制' }, 1400)
}
