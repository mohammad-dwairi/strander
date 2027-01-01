import { bringIntoView, find } from '../scroll/timeline'

/** The example of an agent that asks: an answer is written down, and can be taken back. */
export const startExample = () => {
  const example = find('.try')
  const [state, done, text] = ['.state', '.done', '.text'].map((name) => find(name, example))
  const undo = find<HTMLButtonElement>('.undo', example)
  const answers = [...example.querySelectorAll<HTMLButtonElement>('[data-answer]')]
  const written = find('.written', example)
  written.inert = true

  for (const answer of answers) {
    answer.addEventListener('click', () => {
      text.textContent = answer.dataset.answer ?? ''
      example.dataset.state = 'wrote'
      state.textContent = 'Finished'
      done.textContent = `You said: ${answer.textContent.trim()}. It is in the document now.`
      written.inert = false
      undo.focus({ preventScroll: true })
      // It has its height once it is open.
      setTimeout(() => {
        bringIntoView(written)
      }, 440)
    })
  }

  undo.addEventListener('click', () => {
    example.dataset.state = 'asks'
    state.textContent = 'Waits for you'
    done.textContent = ''
    written.inert = true
    answers[0].focus({ preventScroll: true })
  })
}
