import { find, isCalm } from '../../scroll/timeline'

/** What is pressed next, and how long what comes then is read, in milliseconds. */
interface Press {
  readonly target: HTMLElement
  readonly rest: number
}

/** How long the pointer is on its way. */
const WAY = 900

/** A pointer that uses the window by itself, while it is in sight and until the person uses it, or stops it with the button above. */
export const startDemo = (frame: HTMLElement, nextPress: () => Press) => {
  const pointer = find('.pointer', frame)
  const button = find<HTMLButtonElement>('.plays')
  const says = find('.words-of-step', frame)
  let isPlaying = false
  let isInSight = false
  let timer = 0

  const press = () => {
    const { target, rest } = nextPress()
    const around = frame.getBoundingClientRect()
    const { left, top, width, height } = target.getBoundingClientRect()
    pointer.style.translate = `${left + Math.min(width / 2, 90) - around.left}px ${top + height / 2 - around.top}px`
    timer = window.setTimeout(() => {
      pointer.classList.remove('presses')
      void pointer.offsetWidth
      pointer.classList.add('presses')
      target.click()
      timer = window.setTimeout(press, rest)
    }, WAY + 120)
  }
  const look = () => {
    clearTimeout(timer)
    frame.toggleAttribute('data-plays', isPlaying)
    button.textContent = isPlaying ? 'Pause' : 'Play'
    // Nobody is told of each step that they did not ask for.
    says.setAttribute('aria-live', isPlaying ? 'off' : 'polite')
    if (isPlaying && isInSight) {
      timer = window.setTimeout(press, 900)
    }
  }
  const takeOver = (event: Event) => {
    if (event.isTrusted && isPlaying) {
      isPlaying = false
      look()
    }
  }
  frame.addEventListener('pointerdown', takeOver)
  frame.addEventListener('keydown', takeOver)
  button.addEventListener('click', () => {
    isPlaying = !isPlaying
    look()
  })
  new IntersectionObserver(
    ([entry]) => {
      isInSight = entry.isIntersecting
      look()
    },
    { threshold: 0.35 }
  ).observe(frame)
  isPlaying = !isCalm()
  look()
}
