/** What a step of the text is indented by, as most of its lines have it. */
export const indentOf = (text: string) => {
  const steps = new Map<string, number>()
  let before = 0
  for (const [, blank] of text.slice(0, 50_000).matchAll(/^([\t ]*)\S/gm)) {
    if (blank.startsWith('\t')) {
      steps.set('\t', (steps.get('\t') ?? 0) + 1)
      continue
    }
    const step = blank.length - before
    before = blank.length
    if (step < 2 || step > 8) {
      continue
    }
    const unit = ' '.repeat(step)
    steps.set(unit, (steps.get(unit) ?? 0) + 1)
  }
  const [most] = [...steps].sort(([, a], [, b]) => b - a)
  return most?.[0] ?? '    '
}
