import type { Colour } from '@ipc/types/colour'
import type { Project } from '@ipc/types/project'

/** The colours that a project can have, in the order that they are offered. */
export const colours: readonly { readonly id: Colour; readonly name: string }[] = [
  { id: 'blue', name: 'Blue' },
  { id: 'teal', name: 'Teal' },
  { id: 'green', name: 'Green' },
  { id: 'gold', name: 'Gold' },
  { id: 'orange', name: 'Orange' },
  { id: 'red', name: 'Red' },
  { id: 'pink', name: 'Pink' },
  { id: 'purple', name: 'Purple' }
]

/** The first colour that the fewest of the projects have, so that a new one is told from them at a glance. */
export const rarestOf = (projects: readonly Project[]): Colour => {
  const countOf = (id: Colour) => projects.filter(({ colour }) => colour === id).length
  return colours.reduce((rarest, { id }) => (countOf(id) < countOf(rarest) ? id : rarest), colours[0].id)
}
