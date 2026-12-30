import { LanguageDescription } from '@codemirror/language'
import { highlightTree } from '@lezer/highlight'

import { languages } from '../languages'
import { colours, functionsIn, namesIn } from '../look'

/** A word of a code that has a colour, by the class that gives it. */
export interface ColouredWord {
  readonly from: number
  readonly to: number
  readonly className: string
}

/** Longer code has no colours in a text, so that no text holds the window. */
const MOST = 20_000

/** The language that a block of code names, such as "ts", or nothing for one that nobody knows. */
const languageCalled = (name: string) => LanguageDescription.matchLanguageName(languages, name, false) ?? undefined

/** Whether the words of a language have colours once it is read. */
export const hasColours = (language: string) => languageCalled(language) !== undefined

/** Reads a language, after which `wordsOf` knows its words. One that cannot be read has no colours. */
export const readLanguage = async (language: string) => {
  try {
    await languageCalled(language)?.load()
  } catch (error) {
    console.error(error)
  }
}

/** The words of a code that have a colour, or nothing as long as its language is not read. */
export const wordsOf = (language: string, code: string): readonly ColouredWord[] | undefined => {
  const support = languageCalled(language)?.support
  if (!support) {
    return undefined
  }
  const words: ColouredWord[] = []
  if (code.length <= MOST) {
    const tree = support.language.parser.parse(code)
    const textAt = (from: number, to: number) => code.slice(from, to)
    const names = new Map(namesIn(tree, textAt, functionsIn(tree, textAt)).map((name) => [name.from, name]))
    highlightTree(tree, colours, (from, to, className) => {
      if (!names.has(from)) {
        words.push({ from, to, className })
      }
    })
    words.push(...names.values())
    words.sort((one, other) => one.from - other.from)
  }
  return words
}
