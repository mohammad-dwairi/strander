import { WidgetType } from '@codemirror/view'

/** That a step of a tour is about a line, at the end of that. */
export interface StepSign {
  readonly line: number
  readonly step: number
  readonly title: string
}

/** A small button behind a line, which goes to the step that is about it. */
export class Chip extends WidgetType {
  constructor(
    readonly sign: StepSign,
    readonly onPress: (step: number) => void
  ) {
    super()
  }

  override eq({ sign }: Chip) {
    return sign.step === this.sign.step && sign.title === this.sign.title
  }

  override toDOM() {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'cm-step'
    button.textContent = `Step ${this.sign.step}`
    button.setAttribute('aria-label', `Go to step ${this.sign.step}: ${this.sign.title}`)
    button.addEventListener('click', () => this.onPress(this.sign.step))
    return button
  }

  override ignoreEvent() {
    return true
  }
}
