import { files } from './tours'

/** What gets a colour of its own, each by the name of its class: a comment, a string, a word of the language, a number, a call. */
const PARTS =
  /(?<comment>\/\*\*.*?\*\/)|(?<string>'[^']*'|`[^`]*`)|(?<keyword>\b(?:import|from|export|const|type|async|await|return|if|new)\b)|(?<number>\b\d+\b)|(?<call>\b\w+(?=\())/g

const colour = (into: HTMLElement, text: string) => {
  let from = 0
  for (const found of text.matchAll(PARTS)) {
    into.append(text.slice(from, found.index))
    const part = document.createElement('i')
    part.className = Object.entries(found.groups ?? {}).find(([, words]) => words !== undefined)?.[0] ?? ''
    part.textContent = found[0]
    into.append(part)
    from = found.index + found[0].length
  }
  into.append(text.slice(from) || ' ')
}

/** The lines of a file of the example, or of what a pull request changes in it. */
export const linesOf = (name: string): HTMLElement[] => {
  const isChange = name.startsWith('change:')
  let number = 0
  return files[name].split('\n').map((text) => {
    const line = document.createElement('li')
    const kind = isChange ? text[0] : ' '
    if (kind !== '-') {
      number++
    }
    line.dataset.number = kind === '-' ? '' : String(number)
    if (kind === '+' || kind === '-') {
      line.dataset.kind = kind === '+' ? 'added' : 'removed'
    }
    const code = document.createElement('code')
    colour(code, isChange ? text.slice(1) : text)
    line.append(code)
    return line
  })
}
