// Gives the TypeScript declarations that `cargo test` writes into `target/types` the names of files that the page has, and
// puts them into `src/ipc/types`.
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const FROM = "target/types";
const TO = "src/ipc/types";

/** A type's name, or the way to it, as that of its file, such as `pull-request-read` for `PullRequestRead`. */
const fileNameOf = (/** @type {string} */ type) =>
  type
    .replaceAll("GitHub", "Github")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();

rmSync(TO, { recursive: true, force: true });
for (const file of readdirSync(FROM, { recursive: true, encoding: "utf8" })) {
  if (!file.endsWith(".ts")) {
    continue;
  }
  const text = readFileSync(join(FROM, file), "utf8").replace(
    /(from "\.\/)([\w/]+)(")/g,
    (_, before, type, after) => before + fileNameOf(type) + after,
  );
  const to = join(TO, fileNameOf(file.replace(/\.ts$/, "")) + ".ts");
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, text);
}
