/** Colours come from the tokens in `src/styles`: `tokens.css` and `code-themes.css` alone may write them. */
const colours = {
  'color-no-hex': true,
  'color-named': 'never',
  'function-disallowed-list': ['/^(rgb|hsl)a?$/', '/^(hwb|lab|lch|oklab|oklch|color)$/']
}

/** The corners of a mark, a control, a panel and a dialog, and the sizes of the app. What a person writes grows by `em`. */
const steps = {
  'declaration-property-value-allowed-list': {
    '/radius$/': ['/^((0|1px|3px|6px|9px|12px|50%|inherit|[\\d.]+em)( |$))+$/'],
    'font-size': ['11px', '12px', '13px', '15px', '18px', '28px', 'inherit', '/^[\\d.]+em$/', '/^(var|clamp)\\(/']
  }
}

/** @type {import("stylelint").Config} */
export default {
  ignoreFiles: ['src/styles/tokens.css', 'src/styles/code-themes.css'],
  rules: { ...colours, ...steps }
}
