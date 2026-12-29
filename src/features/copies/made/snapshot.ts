/** What a control becomes in a copy, where nobody can press it. */
const CONTROLS = 'button, a, [contenteditable], [role=button]'

/** What a copy has no use for: what acts, what is there for the keyboard, and the names that this window gave. */
const KEPT = /^(class|style|role|aria-label|aria-hidden|open|start|colspan|rowspan)$/

const IN_SVG = 'svg, svg *'

/** Whether an attribute of an element says something in a copy. */
const isKept = (name: string, hasSource: boolean, isDrawing: boolean) =>
  KEPT.test(name) ||
  // In its own tab a page can be scrolled, and so it can in a copy.
  (name.startsWith('data-') && !/^data-(copied|picture)$/.test(name)) ||
  (hasSource && name === 'src') ||
  (isDrawing && !/^(on|id$|href|xlink)/i.test(name))

/** The words of a control, without what acts in it. */
const wordsOfControl = (control: Element) => {
  const text = document.createElement(control.matches('div, pre') ? 'div' : 'span')
  for (const { name, value } of control.attributes) {
    if (KEPT.test(name) || name.startsWith('data-')) {
      text.setAttribute(name, value)
    }
  }
  text.append(...control.childNodes)
  return text
}

/** The picture of a page of the web, which is in the copy itself, on the light ground that a copy has. */
const pictureOf = (drawing: HTMLCanvasElement) => {
  const page = document.createElement('canvas')
  page.width = drawing.width
  page.height = drawing.height
  const paint = page.getContext('2d')
  if (drawing.hidden || !paint) {
    return []
  }
  paint.fillStyle = 'white'
  paint.fillRect(0, 0, page.width, page.height)
  paint.drawImage(drawing, 0, 0)
  const picture = document.createElement('img')
  picture.className = drawing.className
  picture.src = page.toDataURL('image/jpeg', 0.85)
  return [picture]
}

/** What the window drew, as HTML that stands by itself, and the rules of style that it needs. */
export const snapshotOf = (drawn: Element) => {
  const copy = drawn.cloneNode(true) as Element
  // The icon of a file is a picture beside the app, which is not in the copy.
  for (const picture of copy.querySelectorAll('img')) {
    picture.remove()
  }
  const drawings = drawn.querySelectorAll('canvas')
  for (const [at, canvas] of copy.querySelectorAll('canvas').entries()) {
    canvas.replaceWith(...pictureOf(drawings[at]))
  }
  for (const own of copy.querySelectorAll('[data-only-here]')) {
    own.remove()
  }
  for (const control of copy.querySelectorAll(CONTROLS)) {
    control.replaceWith(wordsOfControl(control))
  }
  for (const element of [copy, ...copy.querySelectorAll('*')]) {
    const hasSource = element.matches('iframe, img')
    const isDrawing = element.matches(IN_SVG)
    for (const { name } of [...element.attributes]) {
      if (!isKept(name, hasSource, isDrawing)) {
        element.removeAttribute(name)
      }
    }
  }
  return { html: copy.outerHTML, style: stylesOf(copy) }
}

/** The rules of the window that apply to something in `copy`, but for those of the whole window. */
const stylesOf = (copy: Element) => {
  const place = document.createElement('div')
  place.append(copy)
  const has = (selector: string) => {
    try {
      // What only says a part or a state of an element applies when the element is there.
      return place.querySelector(selector.replace(/::[\w-]+(\([^)]*\))?/g, '') || '*')
    } catch {
      return null
    }
  }
  const kept = (rules: CSSRuleList): string[] =>
    [...rules].flatMap((rule) => {
      // What applies where there is room for it does so in the copy too.
      if (rule instanceof CSSContainerRule) {
        const inner = kept(rule.cssRules)
        return inner.length > 0 ? `@container ${rule.conditionText} {\n${inner.join('\n')}\n}` : []
      }
      // Somebody can print a copy.
      if (rule instanceof CSSMediaRule && rule.conditionText === 'print') {
        const inner = kept(rule.cssRules)
        return inner.length > 0 ? `@media print {\n${inner.join('\n')}\n}` : []
      }
      const applies =
        rule instanceof CSSStyleRule &&
        !/(^|,\s*)(:root|html|body|\*)|:(hover|focus|active)|data-(hovered|focus)/.test(rule.selectorText) &&
        has(rule.selectorText)
      return applies ? rule.cssText : []
    })
  return [...document.styleSheets, ...document.adoptedStyleSheets].flatMap((sheet) => kept(sheet.cssRules)).join('\n')
}
