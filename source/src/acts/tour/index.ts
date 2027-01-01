import { find } from '../../scroll/timeline'
import { startDemo } from './demo'
import { startStage } from './stage'
import { tours } from './tours'

/** A window of Strander to use: its contents have three tours of code, and each opens over the window as in the app. */
export const startTour = () => {
  const frame = find('.tour .frame')
  const project = find('.project', frame)
  const names = [...project.querySelectorAll<HTMLButtonElement>('button')]
  const shown = find('.shown-tour', frame)
  let opened = 0

  const close = () => {
    frame.dataset.is = 'project'
    shown.inert = true
    project.inert = false
  }
  const stage = startStage(shown, () => {
    const hadFocus = shown.contains(document.activeElement)
    close()
    if (hadFocus) {
      names[opened].focus({ preventScroll: true })
    }
  })
  names.forEach((name, at) => {
    name.addEventListener('click', () => {
      opened = at
      const hadFocus = project.contains(document.activeElement)
      frame.dataset.is = 'tour'
      shown.inert = false
      project.inert = true
      stage.open(tours[at])
      if (hadFocus) {
        stage.next.focus({ preventScroll: true })
      }
    })
  })
  close()

  startDemo(frame, () => {
    if (frame.dataset.is === 'project') {
      return { target: names[opened], rest: 1200 }
    }
    if (stage.next.disabled) {
      opened = (opened + 1) % tours.length
      return { target: stage.close, rest: 5200 }
    }
    return { target: stage.next, rest: 4600 }
  })
}
