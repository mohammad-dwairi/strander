/** What a control becomes in a copy, where nobody can press it. */
const CONTROLS = "button, a, [contenteditable], [role=button]";
/** What a copy has no use for: what acts, what is there for the keyboard, and the names that this window gave. */
const KEPT =
  /^(class|style|role|aria-label|aria-hidden|open|start|colspan|rowspan)$/;
const IN_SVG = "svg, svg *";

/** What the window drew, as HTML that stands by itself, and the rules of style that it needs. */
export function snapshotOf(drawn: Element) {
  const copy = drawn.cloneNode(true) as Element;
  for (const own of copy.querySelectorAll("[data-only-here]")) own.remove();
  for (const control of copy.querySelectorAll(CONTROLS)) {
    const text = document.createElement(
      control.matches("div, pre") ? "div" : "span",
    );
    for (const { name, value } of control.attributes)
      if (KEPT.test(name) || name.startsWith("data-"))
        text.setAttribute(name, value);
    text.append(...control.childNodes);
    control.replaceWith(text);
  }
  // The icon of a file is a picture beside the app, which is not in the copy.
  for (const picture of copy.querySelectorAll("img")) picture.remove();
  for (const element of [copy, ...copy.querySelectorAll("*")]) {
    const isFrame = element.tagName === "IFRAME";
    const isDrawing = element.matches(IN_SVG);
    for (const { name } of [...element.attributes]) {
      const isKept =
        KEPT.test(name) ||
        // In its own tab a page can be scrolled, and so it can in a copy.
        (name.startsWith("data-") && !/^data-(copied|picture)$/.test(name)) ||
        (isFrame && name === "src") ||
        (isDrawing && !/^(on|id$|href|xlink)/i.test(name));
      if (!isKept) element.removeAttribute(name);
    }
  }
  return { html: copy.outerHTML, style: stylesOf(copy) };
}

/** The rules of the window that apply to something in `copy`, but for those of the whole window. */
function stylesOf(copy: Element) {
  const place = document.createElement("div");
  place.append(copy);
  const has = (selector: string) => {
    try {
      // What only says a part or a state of an element applies when the element is there.
      return place.querySelector(
        selector.replace(/::[\w-]+(\([^)]*\))?/g, "") || "*",
      );
    } catch {
      return null;
    }
  };
  const rules: string[] = [];
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets])
    for (const rule of sheet.cssRules)
      if (
        rule instanceof CSSStyleRule &&
        !/(^|,\s*)(:root|html|body|\*)|:(hover|focus|active)|data-(hovered|focus)/.test(
          rule.selectorText,
        ) &&
        has(rule.selectorText)
      )
        rules.push(rule.cssText);
  return rules.join("\n");
}
