import { copyText } from './copy-text'

/** Copies words that are nowhere on screen. */
export const copyWords = (words: string) => {
  const shown = document.createElement('span')
  shown.className = 'selectable'
  shown.textContent = words
  document.body.append(shown)
  const isCopied = copyText(words, shown)
  shown.remove()
  return isCopied
}
