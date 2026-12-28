// @ts-check
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/** Matches a relative import that passes through one of the folders. */
const through = (/** @type {string} */ folders) =>
  `^\\.{1,2}/(.*/)?(${folders})(/|$)`;

const app = { regex: through("app"), message: "Nothing imports src/app." };
const ipc = {
  regex: `${through("ipc")}(?!types/)`,
  message: "Only a feature's queries.ts calls the core.",
};
const tauri = {
  regex: "^@tauri-apps/",
  message: "Only src/ipc/commands.ts talks to the core.",
};

const restrict = (
  /** @type {string[]} */ files,
  /** @type {object[]} */ patterns,
  /** @type {string[]} */ ignores = [],
) => ({
  files,
  ignores,
  rules: { "no-restricted-imports": ["error", { patterns }] },
});

const tests = ["src/**/*.test.{ts,tsx}", "src/test-setup.ts"];

export default defineConfig(
  globalIgnores([
    "dist/",
    "target/",
    "src-tauri/gen/",
    "crates/board/src/engine/board.js",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  restrict(
    ["src/components/**"],
    [
      app,
      ipc,
      tauri,
      {
        regex: through("features"),
        message:
          "A component takes values and callbacks: it knows no feature and no record.",
      },
      {
        regex: "^@tanstack/",
        message: "A component never reads the cache.",
      },
    ],
    tests,
  ),
  restrict(
    ["src/features/**"],
    [app, ipc, tauri],
    [...tests, "src/features/*/queries.ts"],
  ),
  restrict(["src/features/*/queries.ts"], [app, tauri]),
  restrict(["src/app/**", "src/main.tsx"], [tauri], tests),
  restrict(
    ["src/ipc/**"],
    [
      {
        regex: through("app|features|components"),
        message: "src/ipc knows nothing of the page.",
      },
      {
        regex: "^@tauri-apps/(?!api/core$)",
        message: "The page calls commands, and never uses events or windows.",
      },
    ],
    tests,
  ),
  {
    files: ["src/**"],
    ignores: tests,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Import statically, where the import rules see it.",
        },
        {
          selector: "Identifier[name='__TAURI_INTERNALS__']",
          message: "Only src/ipc/commands.ts talks to the core.",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "Text is drawn as text, never as HTML.",
        },
      ],
    },
  },
);
