/** The height of a line of text. */
export const LINE = 19

const widthOfSign = (sign: string) => {
  if (/[iljtfr.,:;'|!()[\] ]/.test(sign)) {
    return 4.3
  }
  if (/[mwMW@%]/.test(sign)) {
    return 11.5
  }
  if (/[A-Z]/.test(sign)) {
    return 9.1
  }
  return sign > '\u2e80' ? 13 : 7.5
}

const exactWidth = (text: string) => {
  let width = 0
  for (const sign of text) {
    width += widthOfSign(sign)
  }
  return width
}

/**
 * About how wide a text is drawn. It is reckoned and not measured, so that a diagram gets the same layout wherever it is
 * made.
 */
export const widthOf = (text: string) => Math.ceil(exactWidth(text))

/** The lines of a text that are at most so wide, as it wraps between words. Each sign is looked at once, because a word can be long. */
export const linesIn = (text: string, most: number) => {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    let width = 0
    const add = (part: string, wide: number) => {
      line += part
      width += wide
    }
    const end = () => {
      lines.push(line)
      line = ''
      width = 0
    }
    const isTooWide = (more: number) => Math.ceil(width + more) > most
    for (const word of paragraph.split(' ')) {
      const wide = exactWidth(word)
      const blank = widthOfSign(' ')
      if (line && isTooWide(blank + wide)) {
        end()
      } else if (line) {
        add(' ', blank)
      }
      if (!isTooWide(wide)) {
        add(word, wide)
        continue
      }
      // A word that is wider than a line is broken.
      for (const sign of word) {
        if (line && isTooWide(widthOfSign(sign))) {
          end()
        }
        add(sign, widthOfSign(sign))
      }
    }
    end()
  }
  return lines
}

/** The size of a text whose lines are at most so wide. */
export const wrapped = (text: string, most: number) => {
  const lines = linesIn(text, most)
  return {
    width: Math.max(...lines.map(widthOf)),
    height: lines.length * LINE
  }
}
