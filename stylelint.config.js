/** Colours come from the tokens in `src/styles`: `tokens.css` and `codeThemes.css` alone may write them. */
const colours = {
  "color-no-hex": true,
  "color-named": "never",
  "function-disallowed-list": [
    "/^(rgb|hsl)a?$/",
    "/^(hwb|lab|lch|oklab|oklch|color)$/",
  ],
};

/** @type {import("stylelint").Config} */
export default {
  ignoreFiles: ["src/styles/tokens.css", "src/styles/codeThemes.css"],
  rules: colours,
};
