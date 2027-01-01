import { clamp, find, startGliding } from '../scroll/timeline'
import { type Act } from '../stage'
import { between } from '../strands'

/** What each of the AI apps does with the same work. */
const APPS = [
  [
    'Claude Code',
    'Working',
    'I read the plan and took PAY-12. The basket is kept for a day now, and I wrote down why.'
  ],
  ['Codex', 'Working', 'I read the same plan, and what Claude Code wrote. I go on with PAY-12, where it stopped.'],
  ['Claude Desktop', 'Finished', 'You asked why the price is kept. It is in the plan, under “What we decided”.'],
  ['Your own app', 'Connected', 'I speak MCP, so I find the same plan, the same board and the same decisions.']
]

/** Another AI app takes the place of the one before, and what is written down stays as it is. */
export const startApps = (section: HTMLElement) => {
  const card = find('.desk .card', section)
  const [name, state, says] = ['b', '.state', '.says'].map((part) => find(part, card))
  const names = [...section.querySelectorAll<HTMLElement>('.apps button')]
  let chosen = 0

  const choose = (next: number) => {
    chosen = next
    names.forEach((button, app) => {
      button.setAttribute('aria-pressed', String(app === next))
    })
    ;[name.textContent, state.textContent, says.textContent] = APPS[next]
    // The card comes in anew each time.
    card.classList.remove('comes')
    void card.offsetWidth
    card.classList.add('comes')
  }
  names.forEach((button, app) => {
    button.addEventListener('click', () => {
      if (app !== chosen) {
        choose(app)
      }
    })
  })
  choose(0)

  return { card, chosen: () => names[chosen] }
}

/** The same on a large screen, with a cable from the chosen name to its card. */
export const startSwitch = (): Act => {
  const section = find('.switch')
  const list = find('.apps ul', section)
  const { card, chosen } = startApps(section)
  const across = startGliding(0)

  return {
    section,
    at: (whole) => {
      const room = { ...whole, thick: whole.thick * 0.7 }
      const { left, right, top } = card.getBoundingClientRect()
      const x = across(chosen().offsetLeft + chosen().offsetWidth / 2) + list.getBoundingClientRect().left
      const from = { x, y: list.getBoundingClientRect().bottom - 12 }
      return { shape: between(room, from, { x: clamp(x, left + 60, right - 60), y: top + 20 }, true) }
    }
  }
}
