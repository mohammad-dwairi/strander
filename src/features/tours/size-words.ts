import type { Tour } from '@ipc/types/tour'

/** How long a tour is, such as "6 steps, 5 files". */
export const sizeWords = ({ steps }: Tour) => {
  const files = new Set(steps.flatMap(({ code }) => code?.file ?? [])).size
  const says = `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`
  return files === 0 ? says : `${says}, ${files} ${files === 1 ? 'file' : 'files'}`
}
