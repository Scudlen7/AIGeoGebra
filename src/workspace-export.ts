import { downloadJson, readableError, sessionExport } from './api'
import { exportPng, exportSvg } from './board'
import { toast } from './Toast'
import type { ModeSession } from './types'

export async function exportWorkspaceFile(
  format: string,
  name: string,
  session: ModeSession & { id?: string | null; name?: string },
  messagesEl: HTMLDivElement | undefined,
  captureWorkspace: () => void,
) {
  try {
    captureWorkspace()
    if (format === 'JSON') return downloadJson(name + '.json', sessionExport({ ...session }))
    const link = document.createElement('a')
    link.download = name + '.' + format.toLowerCase()
    if (format === 'SVG') {
      link.href = URL.createObjectURL(new Blob([await exportSvg()], { type: 'image/svg+xml' }))
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return
    }
    const png = exportPng()
    if (!png && format === 'PNG') throw new Error('此画板没有可导出的图像')
    if (format === 'PNG') {
      link.href = png
      link.click()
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
