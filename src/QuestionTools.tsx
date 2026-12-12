import { createSignal, onCleanup, Show } from 'solid-js'
import { MenuButton } from './MenuButton'

export async function compressQuestion(file: File) {
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    let scale = Math.min(1, 2048 / Math.max(image.width, image.height))
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.fillStyle = 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', .86)
      if (data.startsWith('data:image/jpeg;') && data.length <= 1600023) return data
      scale *= .75
    }
    throw new Error('图片过大')
  } finally { image.close() }
}

type Recognition = {
  lang: string
  start: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: () => void
  onend: () => void
}

export function QuestionTools(props: { prompt: string; fill: (value: string) => void; attach: (file: File) => void; error: (message: string) => void }) {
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
    <input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={() => {
      if (input.files?.[0]) props.attach(input.files[0])
      input.value = ''
    }} />
    <button type="button" class="btn ghost" title="上传题图，也可粘贴图片" onClick={() => input.click()}>上传题图</button>
    <Show when={Speech}><button type="button" class="btn ghost" aria-pressed={listening()} onClick={speak}>{listening() ? '停止录音' : '语音输入'}</button></Show>
  </div>
}
