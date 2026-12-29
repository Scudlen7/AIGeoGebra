import { downloadJson, readableError, sessionExport } from './api'
import { exportPng, exportSvg } from './board'
import { toast } from './Toast'
import type { CalculatorMode, ModeSession } from './types'

const formats = [
  { format: 'PNG', label: '导出图片 (PNG)', icon: 'download' },
  { format: 'SVG', label: '导出矢量图 (SVG)', icon: 'download' },
  { format: 'PDF', label: '导出讲义 (PDF)', icon: 'file-text' },
  { format: 'JSON', label: '导出会话数据 (JSON)', icon: 'download' },
]

export function workspaceExports(mode: CalculatorMode, hasGraphics: boolean) {
  return formats.filter(({ format }) => {
    if (format === 'PNG') return hasGraphics || mode === 'probability'
    if (format === 'SVG') return hasGraphics && mode !== '3d'
    return true
  })
}

export async function exportWorkspaceFile(
  format: string,
  name: string,
  readSession: () => ModeSession & { id?: string | null; name?: string },
  messagesEl: HTMLDivElement | undefined,
  includeImage: boolean,
) {
  try {
    if (format === 'JSON') return downloadJson(name + '.json', sessionExport({ ...readSession() }))
    const link = document.createElement('a')
    link.download = name + '.' + format.toLowerCase()
    const png = includeImage && format !== 'SVG' ? exportPng() : ''
    if (!png && format === 'PNG') throw new Error('此画板没有可导出的图像')
    if (format === 'SVG' || format === 'PNG') {
      const file = format === 'SVG'
        ? new Blob([await exportSvg()], { type: 'image/svg+xml' })
        : new Blob([Uint8Array.from(atob(png.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/png' })
      link.href = URL.createObjectURL(file)
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return
    }
    const sheet = document.createElement('section')
    sheet.className = 'handout'
    const title = document.createElement('h1')
    title.textContent = name
    sheet.append(title)
    messagesEl?.querySelectorAll('article').forEach((item) => sheet.append(item.cloneNode(true)))
    if (png) {
      const image = new Image()
      image.src = png
      await image.decode()
      sheet.append(image)
    }
    document.body.append(sheet)
    try { window.print() } finally { sheet.remove() }
  } catch (error) {
    toast(readableError(error, '导出失败，请重试'))
  }
}
