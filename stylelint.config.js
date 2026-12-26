/** Colours come from the tokens in `src/styles/tokens.css`, the one file that may write them. */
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
  ignoreFiles: ["src/styles/tokens.css"],
  rules: colours,
};
