import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

test('classifies supported image, PDF, and text files and formats sizes', async () => {
  const { classifyFile, formatFileSize } = await loadTs('src/attachments.ts')
  assert.equal(classifyFile(new File(['x'], 'photo.png', { type: 'image/png' })), 'image')
  assert.equal(classifyFile(new File(['x'], 'photo.JPG', { type: '' })), 'image')
  assert.equal(classifyFile(new File(['%PDF'], 'exam.pdf', { type: 'application/pdf' })), 'pdf')
  assert.equal(classifyFile(new File(['a=1'], 'problem.tex', { type: '' })), 'text')
  assert.equal(classifyFile(new File(['{}'], 'data.json', { type: 'application/json' })), 'text')
  assert.equal(classifyFile(new File(['bin'], 'archive.zip', { type: 'application/zip' })), null)
  assert.equal(formatFileSize(512), '512 B')
  assert.equal(formatFileSize(2048), '2 KB')
  assert.equal(formatFileSize(1.5 * 1024 * 1024), '1.5 MB')
})

test('reads text attachments, enforces limits, and builds combined LLM payload', async () => {
  const {
    MAX_TEXT_CHARS,
    buildAttachmentPayload,
    countAttachmentImages,
    prepareAttachment,
  } = await loadTs('src/attachments.ts')

  const note = await prepareAttachment(new File(['\uFEFF已知 AB = 5\r\n求面积'], 'problem.txt', { type: 'text/plain' }))
  assert.equal(note.kind, 'text')
  assert.equal(note.badge, 'TXT')
  assert.equal(note.text, '已知 AB = 5\n求面积')

  const longFile = await prepareAttachment(new File(['x'.repeat(MAX_TEXT_CHARS + 50)], 'long.md', { type: 'text/markdown' }))
  assert.equal(longFile.kind, 'text')
  assert.equal(longFile.text.length, MAX_TEXT_CHARS)
  assert.equal(longFile.truncated, true)

  await assert.rejects(() => prepareAttachment(new File(['   '], 'empty.txt', { type: 'text/plain' })), /内容为空/)
  await assert.rejects(() => prepareAttachment(new File(['x'], 'bad.exe', { type: 'application/octet-stream' })), /暂仅支持/)

  const image = { id: 'i1', kind: 'image', name: 'fig.jpg', size: 1200, dataUrl: 'data:image/jpeg;base64,/9j/2Q==' }
  const scannedPdf = {
    id: 'p1',
    kind: 'pdf',
    name: 'scan.pdf',
    size: 4200,
    badge: 'PDF',
    text: '',
    pageCount: 2,
    pageImages: ['data:image/jpeg;base64,/9j/AA==', 'data:image/jpeg;base64,/9j/BB=='],
  }
  assert.equal(countAttachmentImages([image, note, scannedPdf]), 3)

  const combined = buildAttachmentPayload([image, note, scannedPdf], '')
  assert.match(combined.displayText, /结合附件与图片/)
  assert.match(combined.promptText, /\[附件文件：problem\.txt\]/)
  assert.match(combined.promptText, /已知 AB = 5/)
  assert.deepEqual(combined.images, [
    'data:image/jpeg;base64,/9j/2Q==',
    'data:image/jpeg;base64,/9j/AA==',
    'data:image/jpeg;base64,/9j/BB==',
  ])
})
