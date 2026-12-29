import { copyWords } from './copy-words'

/** Copies a link as it stands in a text, so that it is one again wherever it is pasted. */
export const copyLink = (words: string, href: string) => {
  const said = words.replace(/[\\[\]*_`<~]/g, '\\$&')
  copyWords(`[${said}](${href})`)
}
