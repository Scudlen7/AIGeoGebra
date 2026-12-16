import { createSignal, onCleanup, Show } from 'solid-js'
import { ACCEPTED_FILES } from './attachments'
import { MenuButton } from './MenuButton'

export { compressQuestion } from './attachments'

type Recognition = {
  lang: string
  start: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: () => void
  onend: () => void
}

export function QuestionTools(props: { prompt: string; fill: (value: string) => void; attach: (files: File[]) => void; error: (message: string) => void }) {
  let input!: HTMLInputElement
  const speech = window as Window & Partial<Record<'SpeechRecognition' | 'webkitSpeechRecognition', new () => Recognition>>
  const Speech = speech.SpeechRecognition ?? speech.webkitSpeechRecognition
  const [listening, setListening] = createSignal(false)
  let recognition: Recognition | undefined
  onCleanup(() => recognition?.abort())
  function speak() {
    if (!Speech) return
    if (listening()) { recognition?.abort(); return }
    recognition = new Speech()
    recognition.lang = 'zh-CN'
    recognition.onresult = event => props.fill(props.prompt + event.results[0][0].transcript)
    recognition.onerror = () => props.error('语音识别未完成，请检查麦克风权限或改用键盘输入。')
    recognition.onend = () => setListening(false)
    recognition.start()
    setListening(true)
  }
  return <div class="question-tools">
    <MenuButton class="templates" trigger="题型模板">
      <button type="button" onClick={() => props.fill('已知三角形 ABC，A(0,0)、B(5,0)、C(1,4)，求外接圆及半径。')}>几何 · 三角形外接圆</button>
      <button type="button" onClick={() => props.fill('画出 y=x² 与 y=2x+3，求交点并解释解法。')}>函数 · 曲线交点</button>
      <button type="button" onClick={() => props.fill('已知条件：\n求解目标：\n请逐步解释并验证结果。')}>通用 · 条件与目标</button>
    </MenuButton>
    <input ref={input} hidden type="file" multiple accept={ACCEPTED_FILES} onChange={() => {
      const files = input.files ? Array.from(input.files) : []
      if (files.length) props.attach(files)
      input.value = ''
    }} />
    <button type="button" class="btn ghost" title="上传图片、PDF 或文本文件，也可粘贴或拖拽到输入框" onClick={() => input.click()}>上传文件</button>
    <Show when={Speech}><button type="button" class="btn ghost" aria-pressed={listening()} onClick={speak}>{listening() ? '停止录音' : '语音输入'}</button></Show>
  </div>
}
