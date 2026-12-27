import { expect, it } from "vitest";
import { commandFor } from "./clients";

const path = "/Applications/Strander.app/Contents/MacOS/strander-mcp";

it("should give each app the command that connects it", () => {
  const helper = { path, profile: null };

  expect(commandFor("claude", helper)).toBe(
    `claude mcp add --scope user strander -- ${path}`,
  );
  expect(commandFor("codex", helper)).toBe(`codex mcp add strander -- ${path}`);
  expect(commandFor("other", helper)).toBe(path);
});

it("should quote what a shell would read, and name the profile", () => {
  const helper = { path: "/Users/o'neil/My Apps/strander-mcp", profile: "dev" };

  expect(commandFor("claude", helper)).toBe(
    "claude mcp add --env STRANDER_PROFILE=dev --scope user strander -- '/Users/o'\\''neil/My Apps/strander-mcp'",
  );
});
