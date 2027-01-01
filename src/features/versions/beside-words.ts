import type { Beside } from '@records/version'

/** What a version is compared with, in the words of the button that opens the choice. */
export const besideWords = (beside: Beside) => {
  switch (beside) {
    case 'nothing':
      return 'Compare'
    case 'now':
      return 'Compared with now'
    default:
      return `Compared with version ${beside}`
  }
}
