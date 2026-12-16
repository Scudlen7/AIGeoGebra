import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import { formatFileSize, type ComposerAttachment } from './attachments'
import { Icon } from './Icon'

export type AttachmentPreviewState = {
  items: readonly ComposerAttachment[]
  index: number
}

function fileSubtitle(item: Extract<ComposerAttachment, { kind: 'text' | 'pdf' }>) {
  if (item.pageImages?.length) return `${item.pageImages.length} 页图 · ${formatFileSize(item.size)}`
  if (item.pageCount) return `${item.pageCount} 页 · ${formatFileSize(item.size)}`
  return formatFileSize(item.size)
}

export function AttachmentList(props: {
  items: readonly ComposerAttachment[]
  removable?: boolean
  disabled?: boolean
  compact?: boolean
  onPreview: (items: readonly ComposerAttachment[], index: number) => void
  onRemove?: (id: string) => void
}) {
  return (
    <div class="attachment-strip" classList={{ compact: props.compact }} role="list" aria-label="附件列表">
      <For each={props.items}>{(item, index) => (
        <div
          class="attachment-tile"
          classList={{ 'is-image': item.kind === 'image', 'is-file': item.kind !== 'image' }}
          role="listitem"
        >
          <Show
            when={item.kind === 'image'}
            fallback={(() => {
              const file = item as Extract<ComposerAttachment, { kind: 'text' | 'pdf' }>
              return (
                <button
                  type="button"
                  class="attachment-open attachment-file-btn"
                  aria-label={`查看文件：${file.name}`}
                  title={file.note ? `${file.name}（${file.note}）` : file.name}
                  onClick={() => props.onPreview(props.items, index())}
                >
                  <span class="attachment-badge" classList={{ 'is-pdf': file.kind === 'pdf' }}>{file.badge}</span>
                  <span class="attachment-file-meta">
                    <strong class="attachment-file-name">{file.name}</strong>
                    <small class="attachment-file-sub">{fileSubtitle(file)}</small>
                  </span>
                </button>
              )
            })()}
          >
            <button
              type="button"
              class="attachment-open attachment-image-btn"
              aria-label={`查看图片：${item.name}`}
              title={item.name}
              onClick={() => props.onPreview(props.items, index())}
            >
              <img src={(item as Extract<ComposerAttachment, { kind: 'image' }>).dataUrl} alt={item.name || '题图预览'} />
            </button>
          </Show>
          <Show when={props.removable && props.onRemove}>
            <button
              type="button"
              class="attachment-remove"
              aria-label={`删除 ${item.name}`}
              title="删除"
              disabled={props.disabled}
              onClick={() => props.onRemove?.(item.id)}
            >
              <Icon name="x" />
            </button>
          </Show>
        </div>
      )}</For>
    </div>
  )
}

export function AttachmentPreviewModal(props: {
  state: AttachmentPreviewState | null
  onClose: () => void
}) {
  let dialog!: HTMLDialogElement
  const [slideIndex, setSlideIndex] = createSignal(0)

  const selected = createMemo(() => {
    const state = props.state
    if (!state) return null
    return state.items[state.index] ?? null
  })

  const imageSlides = createMemo(() => {
    const state = props.state
    const item = selected()
    if (!state || !item) return []
    if (item.kind === 'image') {
      return state.items
        .filter((entry): entry is Extract<ComposerAttachment, { kind: 'image' }> => entry.kind === 'image')
        .map(entry => ({ src: entry.dataUrl, title: entry.name, meta: formatFileSize(entry.size) }))
    }
    if (item.pageImages?.length) {
      return item.pageImages.map((src, idx) => ({
        src,
        title: item.name,
        meta: `第 ${idx + 1} / ${item.pageImages!.length} 页${item.note ? ` · ${item.note}` : ''}`,
      }))
    }
    return []
  })

  createEffect(() => {
    const state = props.state
    if (!state) {
      if (dialog?.open) dialog.close()
      return
    }
    const item = state.items[state.index]
    if (item?.kind === 'image') {
      const onlyImages = state.items.filter(entry => entry.kind === 'image')
      const idx = onlyImages.findIndex(entry => entry.id === item.id)
      setSlideIndex(idx >= 0 ? idx : 0)
    } else {
      setSlideIndex(0)
    }
    if (dialog && !dialog.open) dialog.showModal()
  })

  function step(delta: number) {
    const total = imageSlides().length
    if (total <= 1) return
    setSlideIndex(current => (current + delta + total) % total)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!props.state || imageSlides().length <= 1) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      step(-1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      step(1)
    }
  }

  createEffect(() => {
    if (!props.state) return
    window.addEventListener('keydown', handleKeyDown)
    onCleanup(() => window.removeEventListener('keydown', handleKeyDown))
  })

  const activeSlide = createMemo(() => {
    const slides = imageSlides()
    return slides[slideIndex()] ?? slides[0] ?? null
  })

  return (
    <dialog
      ref={dialog}
      class="attachment-modal"
      aria-label="附件预览"
      onClose={props.onClose}
      onClick={event => {
        if (event.target === dialog) dialog.close()
      }}
    >
      <Show when={selected()}>{(item) => (
        <div class="attachment-modal-card" classList={{ 'is-text-preview': imageSlides().length === 0 }}>
          <header class="attachment-modal-head">
            <div class="attachment-modal-title">
              <Show when={item().kind !== 'image'}>
                <span class="attachment-badge" classList={{ 'is-pdf': item().kind === 'pdf' }}>
                  {(item() as Extract<ComposerAttachment, { kind: 'text' | 'pdf' }>).badge}
                </span>
              </Show>
              <div class="attachment-modal-heading">
                <strong title={item().name}>{activeSlide()?.title ?? item().name}</strong>
                <small>
                  {activeSlide()
                    ? `${activeSlide()!.meta}${imageSlides().length > 1 && item().kind === 'image' ? ` · ${slideIndex() + 1} / ${imageSlides().length}` : ''}`
                    : (item() as Extract<ComposerAttachment, { kind: 'text' | 'pdf' }>).note || formatFileSize(item().size)}
                </small>
              </div>
            </div>
            <button
              type="button"
              class="icon-btn attachment-modal-close"
              aria-label="关闭预览"
              onClick={() => dialog.close()}
            >
              <Icon name="x" />
            </button>
          </header>

          <Show
            when={activeSlide()}
            fallback={(() => {
              const file = item() as Extract<ComposerAttachment, { kind: 'text' | 'pdf' }>
              return (
                <div class="attachment-modal-doc">
                  <Show when={file.kind === 'pdf'}>
                    <p class="attachment-modal-tip">已提取文本内容随本轮发送；若原 PDF 含几何图形，可直接截图粘贴补充。</p>
                  </Show>
                  <pre class="attachment-modal-text">{file.text}</pre>
                </div>
              )
            })()}
          >{(slide) => (
            <div class="attachment-modal-stage">
              <Show when={imageSlides().length > 1}>
                <button
                  type="button"
                  class="attachment-modal-nav is-prev"
                  aria-label="上一张"
                  onClick={() => step(-1)}
                >
                  ‹
                </button>
              </Show>
              <img class="attachment-modal-img" src={slide().src} alt={slide().title || '附件大图预览'} />
              <Show when={imageSlides().length > 1}>
                <button
                  type="button"
                  class="attachment-modal-nav is-next"
                  aria-label="下一张"
                  onClick={() => step(1)}
                >
                  ›
                </button>
              </Show>
            </div>
          )}</Show>
        </div>
      )}</Show>
    </dialog>
  )
}
