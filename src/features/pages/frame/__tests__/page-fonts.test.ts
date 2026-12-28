import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The core has the typefaces in a page of HTML, so that it reaches nothing, and the packages have those of the app.
it.each([
  ["inter", "inter-latin-400-normal"],
  ["inter", "inter-latin-600-normal"],
  ["bricolage-grotesque", "bricolage-grotesque-latin-700-normal"],
])("should have the typeface of the app in a page: %s, %s", (font, file) => {
  const own = readFileSync(
    `crates/core/src/html_pages/look/typefaces/${file}.woff2`,
  );

  expect(
    own.equals(
      readFileSync(`node_modules/@fontsource/${font}/files/${file}.woff2`),
    ),
  ).toBe(true);
});
