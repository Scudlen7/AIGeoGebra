import { onCleanup, onMount } from 'solid-js'

export function LiquidTitle() {
  let title!: HTMLHeadingElement
  let effects!: HTMLDivElement
  onMount(() => {
    const hero = title.parentElement!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const letters = Array.from(title.querySelectorAll<HTMLSpanElement>('span > span'))
    let lastDot = 0

    function clear() {
      for (const letter of letters) letter.style.removeProperty('--pressure')
    }
    function reset() {
      clear()
      effects.replaceChildren()
      if (reduced.matches) {
        for (const animation of title.getAnimations({ subtree: true })) animation.cancel()
      }
    }
    function interact(event: PointerEvent | MouseEvent) {
      if (reduced.matches) return
      const wave = event.type === 'click'
      if (wave && !event.detail) return
      if (!wave && event instanceof PointerEvent && event.pointerType === 'touch') return
      const { clientX: x, clientY: y } = event
      const radius = Math.min(180, hero.clientWidth * .25)
      const bounds = effects.getBoundingClientRect()
      // Read resting positions together, before changing any glyph weights.
      const boxes = letters.map(letter => letter.parentElement!.getBoundingClientRect())
      letters.forEach((letter, index) => {
        const box = boxes[index]
        const distance = Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2)
        if (wave) {
          letter.animate([{}, { transform: 'scale(1.03,1.1)', fontWeight: 800, offset: .32 }, {}],
            { delay: distance / .9, duration: 460, easing: 'ease-out' })
        } else {
          letter.style.setProperty('--pressure', String(Math.max(0, 1 - distance / radius) ** 2))
        }
      })
      if (!wave && event.timeStamp - lastDot < 20) return
      lastDot = event.timeStamp
      const mark = document.createElement('i')
      mark.className = wave ? 'ripple' : 'trail'
      mark.style.left = x - bounds.x + 'px'
      mark.style.top = y - bounds.y + 'px'
      mark.onanimationend = () => mark.remove()
      effects.append(mark)
    }
    hero.addEventListener('pointermove', interact)
    hero.addEventListener('pointerleave', clear)
    hero.addEventListener('click', interact)
    reduced.addEventListener('change', reset)
    onCleanup(() => {
      hero.removeEventListener('pointermove', interact)
      hero.removeEventListener('pointerleave', clear)
      hero.removeEventListener('click', interact)
      reduced.removeEventListener('change', reset)
      reset()
    })
  })

  return <>
    <div ref={effects} class="liquid-effects" aria-hidden="true" />
    <h1 id="home-title" ref={title} aria-label="AI GeoGebra">
      {Array.from('AI GeoGebra', (char, i) => (
        <span aria-hidden="true" data-char={char} style={{ '--i': i }}><span>{char}</span></span>
      ))}
    </h1>
  </>
}
