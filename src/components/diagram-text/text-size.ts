/** The height of a line of text. */
export const LINE = 19

/**
 * About how wide a text is drawn. It is reckoned and not measured, so that a diagram gets the same layout wherever it is
 * made.
 */
export const widthOf = (text: string) => {
  let width = 0
  for (const sign of text) {
    width += /[iljtfr.,:;'|!()[\] ]/.test(sign)
      ? 4.3
      : /[mwMW@%]/.test(sign)
        ? 11.5
        : /[A-Z]/.test(sign)
          ? 9.1
          : sign > '\u2e80'
            ? 13
            : 7.5
  }
  return Math.ceil(width)
}

/** The lines of a text that are at most so wide, as it wraps between words. */
export const linesIn = (text: string, most: number) => {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && widthOf(next) > most) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
      // A word that is wider than a line is broken.
      while (widthOf(line) > most) {
        let end = line.length - 1
        while (end > 1 && widthOf(line.slice(0, end)) > most) {
          end--
        }
        lines.push(line.slice(0, end))
        line = line.slice(end)
      }
    }
    lines.push(line)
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
