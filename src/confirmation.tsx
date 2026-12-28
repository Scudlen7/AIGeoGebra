import { createSignal, createUniqueId } from 'solid-js'

export function dialogTrigger(open: () => void) {
  return (event: MouseEvent & { currentTarget: HTMLButtonElement }) => {
    // WebKit doesn't focus clicked buttons before showModal captures the return target.
    event.currentTarget.focus({ preventScroll: true })
    open()
  }
}

type Confirmation = {
  title: string
  description: string
  action: string
  onConfirm: () => void
}

export function createConfirmation() {
  const id = createUniqueId()
  const [options, setOptions] = createSignal<Confirmation>()
  let dialog!: HTMLDialogElement

  return {
    ask(next: Confirmation) {
      setOptions(next)
      dialog.showModal()
    },
    dialog: (
      <dialog class="dashboard-dialog" ref={dialog} aria-labelledby={id} aria-describedby={`${id}-description`}>
        <h2 id={id}>{options()?.title}</h2>
        <p id={`${id}-description`} class="dialog-copy">{options()?.description}</p>
        <div class="dashboard-dialog-actions">
          <button class="btn ghost" type="button" autofocus onClick={() => dialog.close()}>取消</button>
          <button class="btn danger" type="button" onClick={() => {
            dialog.close()
            options()?.onConfirm()
          }}>{options()?.action}</button>
        </div>
      </dialog>
    ),
  }
}
