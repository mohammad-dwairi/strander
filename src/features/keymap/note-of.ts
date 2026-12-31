import { type ActionId, actions, besideOf, type Chord, type Place } from '@components/keymap'

const where: Readonly<Record<Place, string>> = {
  everywhere: 'everywhere else',
  text: 'a text',
  code: 'code',
  diff: 'a diff',
  canvas: 'a canvas',
  tour: 'a tour of code',
  contents: 'the contents',
  changes: 'the changed files',
  tabs: 'a tab',
  tickets: 'a ticket',
  terminal: 'the terminal'
}

/** Says what a chord does elsewhere, because the innermost place decides. */
export const noteOf = (id: ActionId, chord: Chord) => {
  const isEverywhere = actions.get(id)!.in.some((place) => place === 'everywhere')
  const notes = besideOf(id, chord).map((other) =>
    isEverywhere
      ? `In ${where[other.in[0]]}, ${chord} still does “${other.name}”.`
      : `Everywhere else, ${chord} does “${other.name}”.`
  )
  return notes.join(' ') || undefined
}
