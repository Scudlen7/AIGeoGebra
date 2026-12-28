// Protocol text is not a tool call. Never interpret or execute commands embedded in it.
const TOOL_MARKUP_RE =
  /<\s*[｜|]*\s*DSML\b|<\s*\/?\s*(?:tool_call|function_calls)\b|<\s*[｜|]+\s*tool[_▁]?calls?(?:[_▁](?:begin|end|section))?[｜|]*|<\s*invoke\s+name\s*=|<\s*\/\s*invoke\b/i

const TOOL_TAG_PREFIXES = ['dsml', 'tool_call', 'tool_calls', 'function_calls', 'invoke']

function isPendingToolTag(tail: string) {
  const afterLt = tail.slice(1).trimStart()
  if (!afterLt || /^[｜|]+$/.test(afterLt)) return true
  const stripped = afterLt.replace(/^[｜|\/\s]+/, '')
  if (!stripped) return true
  const normalized = stripped.replace(/▁/g, '_').toLowerCase()
  const head = normalized.split(/[\s>｜|]/)[0]
  const hasBoundary = /[\s｜|]/.test(stripped)
  if (/^[｜|]/.test(afterLt) && head.startsWith('tool_call')) return true
  return TOOL_TAG_PREFIXES.some(prefix => (hasBoundary ? head === prefix : prefix.startsWith(head)))
}

export function toolMarkupStart(text: string) {
  return text.search(TOOL_MARKUP_RE)
}

export function assistantText(text: string, streaming = false) {
  const marker = toolMarkupStart(text)
  if (marker >= 0) return text.slice(0, marker).trimEnd() + (streaming ? '' : '\n\n模型返回了无效的工具调用，这部分操作未执行，请重试。')
  // Hold only an incomplete tag prefix that could become tool markup so math like $x < 3$ streams cleanly.
  if (streaming) {
    const last = text.lastIndexOf('<')
    if (last >= 0 && !text.slice(last).includes('>') && isPendingToolTag(text.slice(last))) {
      return text.slice(0, last)
    }
  }
  return text
}
