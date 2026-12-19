import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import markedKatex from 'marked-katex-extension'
import 'katex/dist/katex.min.css'

const marked = new Marked()
marked.use(
  markedKatex({
    throwOnError: false,
    nonStandard: true,
  }),
)

function escapeAttr(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

marked.use({
  renderer: {
    code({ text, lang }) {
      const safeLang = (lang || '').trim().split(/\s+/)[0] || ''
      const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      const label = safeLang ? `<span class="code-lang">${escapeAttr(safeLang)}</span>` : '<span class="code-lang">代码</span>'
      return `<div class="code-block"><div class="code-block-head">${label}<button type="button" class="code-copy-btn" data-copy-code="1">复制</button></div><pre><code${safeLang ? ` class="language-${escapeAttr(safeLang)}"` : ''}>${escaped}</code></pre></div>`
    },
  },
})

export function renderMarkdown(source: string) {
  const html = marked.parse(source, { async: false })
  return DOMPurify.sanitize(html, { ADD_ATTR: ['data-copy-code'] }).replace(/(<\/span>)([，。；、！？])/g, '$1\u2060$2')
}

if (import.meta.env.DEV) {
  Object.assign(window, { __renderMarkdown: renderMarkdown })
}
