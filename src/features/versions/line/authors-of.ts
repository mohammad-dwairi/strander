import { authorOf, type News } from '@records/version'

/** Who wrote what is new. */
export const authorsOf = ({ first, last }: News) =>
  first.app === last.app ? authorOf(last) : `${authorOf(first)} and ${authorOf(last)}`
