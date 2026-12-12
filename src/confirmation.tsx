import { createSignal, createUniqueId } from 'solid-js'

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
