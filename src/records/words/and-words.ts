const list = new Intl.ListFormat('en-US')

/** "a, b, and c" */
export const andWords = (words: Iterable<string>) => list.format(words)
