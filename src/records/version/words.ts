import type { Version } from '@ipc/types/version'

/** Who wrote a version: the name of an app, or the person. */
export const authorOf = ({ app }: Version) => app ?? 'You'

export const versionName = (number: number) => `Version ${number}`

/** What a version is: its name, or else what made it. Nothing for one that the person saved without a name. */
export const aboutOf = ({ number, name, origin }: Version) => {
  if (name) {
    return name
  }
  switch (origin.how) {
    case 'saved':
      return undefined
    case 'typed':
      return 'What you typed until then'
    case 'written':
      return number === 1 ? 'The first text' : 'Changed the text'
    case 'back':
      return `Back to version ${origin.to}`
  }
}
