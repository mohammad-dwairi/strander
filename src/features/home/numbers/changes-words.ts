import type { Count } from '@ipc/types/count'
import { count } from '@records/tracker'

/** "9 changes, 5 by you and 4 by AI apps", or by whom all of them are. */
export const changesWords = ({ person, apps }: Count) => {
  const words = count(person + apps, 'change')
  if (person > 0 && apps > 0) {
    return `${words}, ${person} by you and ${apps} by AI apps`
  }
  return person + apps > 0 ? `${words} by ${apps > 0 ? 'AI apps' : 'you'}` : words
}
