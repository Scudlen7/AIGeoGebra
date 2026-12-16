export const MAX_ATTACHMENTS = 6
export const MAX_IMAGES = 6
export const MAX_TEXT_CHARS = 30_000
export const MAX_IMAGE_DATA_URL_LENGTH = 1600023
export const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024
export const MAX_PDF_FILE_BYTES = 15 * 1024 * 1024

export const ACCEPTED_FILES = 'image/png,image/jpeg,image/webp,.pdf,.txt,.md,.csv,.json,.tex'

export type ComposerAttachment =
  | {
      id: string
      kind: 'image'
      name: string
      size: number
      dataUrl: string
    }
  | {
      id: string
      kind: 'text' | 'pdf'
      name: string
      size: number
      badge: string
      text: string
      truncated?: boolean
      pageCount?: number
      pageImages?: string[]
      note?: string
    }

const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp'])
const TEXT_EXT_BADGES: Record<string, string> = {
  txt: 'TXT',
  md: 'MD',
  markdown: 'MD',
  csv: 'CSV',
  json: 'JSON',
  tex: 'TEX',
}
const TEXT_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/x-tex',
  'text/x-tex',
])

let sequence = 0
function nextId() {
  return `att-${Date.now().toString(36)}-${++sequence}`
}

function fileExtension(name: string) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

export function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function classifyFile(file: File): 'image' | 'pdf' | 'text' | null {
  const ext = fileExtension(file.name)
  const mime = (file.type || '').toLowerCase()
  if (IMAGE_MIMES.has(mime) || (!mime && IMAGE_EXTS.has(ext)) || (mime === 'application/octet-stream' && IMAGE_EXTS.has(ext))) {
    return 'image'
  }
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (ext in TEXT_EXT_BADGES || TEXT_MIMES.has(mime)) return 'text'
  return null
}

export function countAttachmentImages(items: readonly ComposerAttachment[]) {
  let total = 0
  for (const item of items) {
    if (item.kind === 'image') total += 1
    else if (item.pageImages?.length) total += item.pageImages.length
  }
  return total
}

function encodeCanvasAsJpeg(
  sourceWidth: number,
  sourceHeight: number,
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void,
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('浏览器不支持画布压缩')
  let scale = Math.min(1, 2048 / Math.max(sourceWidth, sourceHeight, 1))
  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = Math.max(1, Math.round(sourceWidth * scale))
    canvas.height = Math.max(1, Math.round(sourceHeight * scale))
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    draw(context, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', 0.86)
    if (data.startsWith('data:image/jpeg;') && data.length <= MAX_IMAGE_DATA_URL_LENGTH) return data
    scale *= 0.75
  }
  throw new Error('图片过大，压缩后仍超过 1.2 MB')
}

export async function compressQuestion(file: File) {
  const image = await createImageBitmap(file)
  try {
    return encodeCanvasAsJpeg(image.width, image.height, (context, width, height) => {
      context.drawImage(image, 0, 0, width, height)
    })
  } finally {
    image.close()
  }
}

async function readTextAttachment(file: File): Promise<ComposerAttachment> {
  if (file.size > MAX_TEXT_FILE_BYTES) {
    throw new Error(`文本文件「${file.name}」超过 2 MB 上限`)
  }
  const raw = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!raw) throw new Error(`文件「${file.name}」内容为空`)
  const truncated = raw.length > MAX_TEXT_CHARS
  const text = truncated ? raw.slice(0, MAX_TEXT_CHARS) : raw
  const ext = fileExtension(file.name)
  return {
    id: nextId(),
    kind: 'text',
    name: file.name || '未命名文件.txt',
    size: file.size,
    badge: TEXT_EXT_BADGES[ext] || 'TXT',
    text,
    ...(truncated ? { truncated: true, note: `内容较长，已截取前 ${MAX_TEXT_CHARS.toLocaleString('zh-CN')} 字` } : {}),
  }
}

async function loadPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  if (worker.default && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  }
  return pdfjs
}

async function readPdfAttachment(file: File, remainingImageSlots: number): Promise<ComposerAttachment> {
  if (file.size > MAX_PDF_FILE_BYTES) {
    throw new Error(`PDF 文件「${file.name}」超过 15 MB 上限`)
  }
  const pdfjs = await loadPdfJs()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const loadingTask = pdfjs.getDocument({ data: bytes })
  const doc = await loadingTask.promise
  try {
    const pageCount = doc.numPages
    const chunks: string[] = []
    let totalChars = 0
    let truncated = false
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await doc.getPage(pageNumber)
      try {
        const content = await page.getTextContent()
        const line = content.items
          .map(item => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/[ \t]+/g, ' ')
          .trim()
        if (line) {
          const block = pageCount > 1 ? `--- 第 ${pageNumber} 页 ---\n${line}` : line
          if (totalChars + block.length > MAX_TEXT_CHARS) {
            const room = MAX_TEXT_CHARS - totalChars
            if (room > 0) chunks.push(block.slice(0, room))
            truncated = true
            break
          }
          chunks.push(block)
          totalChars += block.length + 2
        }
      } finally {
        page.cleanup()
      }
    }
    const text = chunks.join('\n\n').trim()
    const nonWhitespace = text.replace(/\s+/g, '').length
    if (nonWhitespace >= 40) {
      return {
        id: nextId(),
        kind: 'pdf',
        name: file.name || '未命名.pdf',
        size: file.size,
        badge: 'PDF',
        text,
        pageCount,
        ...(truncated ? { truncated: true } : {}),
        note: truncated
          ? `共 ${pageCount} 页，已截取前 ${MAX_TEXT_CHARS.toLocaleString('zh-CN')} 字`
          : `共 ${pageCount} 页 · 已提取文本`,
      }
    }

    // Scanned or diagram-only PDF: render pages to JPEG images within remaining image quota.
    if (remainingImageSlots <= 0) {
      throw new Error(`「${file.name}」为扫描件 PDF，但本轮图片数量已达 ${MAX_IMAGES} 张上限`)
    }
    const renderCount = Math.min(pageCount, remainingImageSlots)
    const pageImages: string[] = []
    for (let pageNumber = 1; pageNumber <= renderCount; pageNumber++) {
      const page = await doc.getPage(pageNumber)
      try {
        const baseViewport = page.getViewport({ scale: 1 })
        const renderScale = Math.min(2, 2048 / Math.max(baseViewport.width, baseViewport.height, 1))
        const viewport = page.getViewport({ scale: renderScale })
        const sourceCanvas = document.createElement('canvas')
        sourceCanvas.width = Math.max(1, Math.round(viewport.width))
        sourceCanvas.height = Math.max(1, Math.round(viewport.height))
        const sourceContext = sourceCanvas.getContext('2d')
        if (!sourceContext) throw new Error('浏览器不支持 PDF 页面渲染')
        sourceContext.fillStyle = 'white'
        sourceContext.fillRect(0, 0, sourceCanvas.width, sourceCanvas.height)
        await page.render({ canvas: sourceCanvas, canvasContext: sourceContext, viewport }).promise
        pageImages.push(
          encodeCanvasAsJpeg(sourceCanvas.width, sourceCanvas.height, (context, width, height) => {
            context.drawImage(sourceCanvas, 0, 0, width, height)
          }),
        )
      } finally {
        page.cleanup()
      }
    }
    return {
      id: nextId(),
      kind: 'pdf',
      name: file.name || '未命名.pdf',
      size: file.size,
      badge: 'PDF',
      text,
      pageCount,
      pageImages,
      note:
        pageCount > renderCount
          ? `扫描件已转前 ${renderCount} 页图片（共 ${pageCount} 页）`
          : `扫描件已转 ${renderCount} 页图片`,
    }
  } finally {
    await loadingTask.destroy()
  }
}

export async function prepareAttachment(
  file: File,
  options: { remainingImageSlots?: number } = {},
): Promise<ComposerAttachment> {
  const kind = classifyFile(file)
  if (!kind) {
    throw new Error('暂仅支持图片（PNG/JPEG/WebP）、PDF 及 TXT/MD/CSV/JSON/TEX 文件。')
  }
  const remainingImageSlots = options.remainingImageSlots ?? MAX_IMAGES
  if (kind === 'image') {
    if (remainingImageSlots <= 0) {
      throw new Error(`单轮最多携带 ${MAX_IMAGES} 张图片`)
    }
    const dataUrl = await compressQuestion(file)
    return {
      id: nextId(),
      kind: 'image',
      name: file.name || '粘贴的图片.jpg',
      size: file.size,
      dataUrl,
    }
  }
  if (kind === 'pdf') return readPdfAttachment(file, remainingImageSlots)
  return readTextAttachment(file)
}

export function buildAttachmentPayload(items: readonly ComposerAttachment[], input: string) {
  const trimmed = input.trim()
  const images: string[] = []
  const fileSections: string[] = []
  let hasNonImageFile = false

  for (const item of items) {
    if (item.kind === 'image') {
      images.push(item.dataUrl)
      continue
    }
    hasNonImageFile = true
    if (item.pageImages?.length) images.push(...item.pageImages)
    if (item.text.trim()) {
      const meta = [
        item.pageCount ? `共 ${item.pageCount} 页` : '',
        item.truncated ? `已截取前 ${MAX_TEXT_CHARS.toLocaleString('zh-CN')} 字` : '',
      ]
        .filter(Boolean)
        .join('，')
      const header = meta ? `[附件文件：${item.name}（${meta}）]` : `[附件文件：${item.name}]`
      fileSections.push(`${header}\n${item.text}`)
    }
  }

  const defaultText = !items.length
    ? ''
    : images.length && hasNonImageFile
      ? '请结合附件与图片中的数学题，列出条件并解答，按需作图。'
      : images.length
        ? '请识别图片中的数学题，列出条件并解答，按需作图。'
        : '请阅读附件中的数学内容，列出已知条件并解答，按需作图。'

  const displayText = trimmed || defaultText
  const promptText = fileSections.length
    ? `${displayText}\n\n${fileSections.join('\n\n')}`
    : displayText

  return { displayText, promptText, images }
}
