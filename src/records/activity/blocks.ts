const fence = /^\s*(`{3,}|~{3,})/

/** The blocks of a text in Markdown. A blank line in code parts nothing. */
export const blocksOf = (text: string) => {
  const blocks: string[][] = []
  let open: string | undefined
  let isNew = true
  for (const line of text.split('\n')) {
    if (!open && !line.trim()) {
      isNew = true
      continue
    }
    if (isNew) {
      blocks.push([])
    }
    isNew = false
    blocks.at(-1)!.push(line)
    const [, sign] = fence.exec(line) ?? []
    if (!open) {
      open = sign
    } else if (sign?.startsWith(open)) {
      open = undefined
    }
  }
  return blocks.map((lines) => lines.join('\n'))
}
