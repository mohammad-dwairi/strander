// @vitest-environment node
import { load } from "js-yaml";
import { expect, it } from "vitest";
import lockfile from "../pnpm-lock.yaml?raw";

/** What parses the HTML in a Markdown text into elements. The renderer turns that HTML into text only without them. */
const htmlParsers = /^\/?(rehype-(raw|parse|dom.*)|hast-util-(raw|from-.*))@/;

const { packages } = load(lockfile) as { packages: Record<string, unknown> };

it("should tell a plugin that parses raw HTML by its name", () => {
  expect("rehype-raw@7.0.0").toMatch(htmlParsers);
  expect("hast-util-from-html@2.0.3").toMatch(htmlParsers);
  expect("rehype-highlight@7.0.2").not.toMatch(htmlParsers);
});

it("should have no plugin that parses raw HTML among the dependencies, also of the dependencies", () => {
  const names = Object.keys(packages);

  expect(names.some((name) => name.startsWith("react-markdown@"))).toBe(true);
  expect(names.filter((name) => htmlParsers.test(name))).toEqual([]);
});
