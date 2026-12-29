import type { Count } from '@ipc/types/count'
import { count } from '@records/tracker'

/** "9 changes, 3 by AI apps" */
export const changesWords = ({ person, apps }: Count) =>
  `${count(person + apps, 'change')}${apps > 0 ? `, ${apps} by AI apps` : ''}`
