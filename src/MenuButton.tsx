import { Show, createEffect, createSignal, onCleanup, type JSX, type ParentProps } from 'solid-js'

export function MenuButton(props: ParentProps<{ class: string; trigger: JSX.Element; label?: string; disabled?: boolean }>) {
  const [open, setOpen] = createSignal(false)
  let root!: HTMLDivElement
  let button!: HTMLButtonElement

  function dismiss() {
    setOpen(false)
    button.focus({ preventScroll: true })
  }

  createEffect(() => {
    if (!open()) return
    function outside(event: Event) {
      if (event.target instanceof Node && !root.contains(event.target)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape, true)
    onCleanup(() => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape, true)
    })
  })

  return (
    <div class={`menu-button ${props.class}`} ref={root}>
      <button class="btn ghost" type="button" ref={button} aria-label={props.label} title={props.label}
        aria-expanded={open()} disabled={props.disabled} onClick={() => setOpen(!open())}>{props.trigger}</button>
      <Show when={open()}>
        <div class="menu" on:click={dismiss}>{props.children}</div>
      </Show>
    </div>
  )
}
