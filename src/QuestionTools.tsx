import { createSignal, For, onCleanup, Show } from 'solid-js'
import { ACCEPTED_FILES } from './attachments'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { modeDefinition } from './modes'
import type { CalculatorMode } from './types'

export { compressQuestion } from './attachments'

type Recognition = {
  lang: string
  start: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: () => void
  onend: () => void
}

export function QuestionTools(props: {
  mode: CalculatorMode
  prompt: string
  fill: (value: string) => void
  attach: (files: File[]) => void
  error: (message: string) => void
}) {
  let input!: HTMLInputElement
  const speech = window as Window & Partial<Record<'SpeechRecognition' | 'webkitSpeechRecognition', new () => Recognition>>
  const Speech = speech.SpeechRecognition ?? speech.webkitSpeechRecognition
  const [listening, setListening] = createSignal(false)
  let recognition: Recognition | undefined
  onCleanup(() => recognition?.abort())
  function speak() {
    if (!Speech) return
    if (listening()) { recognition?.abort(); return }
    try {
      recognition = new Speech()
      recognition.lang = 'zh-CN'
      recognition.onresult = event => props.fill(props.prompt + event.results[0][0].transcript)
      recognition.onerror = () => props.error('语音识别未完成，请检查麦克风权限或改用键盘输入。')
      recognition.onend = () => setListening(false)
      recognition.start()
      setListening(true)
    } catch {
      setListening(false)
      props.error('当前浏览器无法启动语音识别，请改用键盘输入。')
    }
  }
  const actions = () => (
    <>
      <button type="button" class="btn ghost" title="上传图片、PDF 或文本文件，也可粘贴或拖拽到输入框" onClick={() => input.click()}>
        <Icon name="paperclip" /><span>上传文件</span>
      </button>
      <Show when={Speech}>
        <button type="button" class="btn ghost" classList={{ 'is-listening': listening() }} aria-pressed={listening()} onClick={speak}>
          <Icon name="mic" /><span>{listening() ? '停止录音' : '语音输入'}</span>
        </button>
      </Show>
    </>
  )
  const templates = () => modeDefinition(props.mode).templates
  return (
    <div class="question-tools">
      <MenuButton class="templates" trigger={<><Icon name="sparkles" /><span>题型模板</span></>}>
        <For each={templates()}>{(item) => (
          <button type="button" onClick={() => props.fill(item.prompt)}>{item.label}</button>
        )}</For>
      </MenuButton>
      <input ref={input} hidden type="file" multiple accept={ACCEPTED_FILES} onChange={() => {
        const files = input.files ? Array.from(input.files) : []
        if (files.length) props.attach(files)
        input.value = ''
      }} />
      <div class="input-actions">{actions()}</div>
      <MenuButton class="compact-tools" label={!Speech ? '添加文件' : listening() ? '停止录音或添加文件' : '添加文件或语音'}
        trigger={<><Icon name={listening() ? 'mic' : 'plus'} /><span>{listening() ? '录音中' : '添加'}</span></>}>
        {actions()}
      </MenuButton>
    </div>
  )
}
