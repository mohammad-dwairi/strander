import type { Helper } from "../../ipc/types/Helper";

export const clients = [
  { id: "claude", name: "Claude Code" },
  { id: "codex", name: "Codex" },
  { id: "other", name: "Another app" },
] as const;

export type Client = (typeof clients)[number]["id"];

/** A word as a shell takes it, whatever is in it. */
const quoted = (word: string) =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`;

/** What connects an app: a command for a terminal, or for another app the one that it starts by itself. */
export function commandFor(client: Client, { path, name, profile }: Helper) {
  const variable = profile && quoted(`STRANDER_PROFILE=${profile}`);
  const helper = quoted(path);
  const env = variable ? `--env ${variable} ` : "";
  switch (client) {
    case "claude":
      return `claude mcp add ${env}--scope user ${name} -- ${helper}`;
    case "codex":
      return `codex mcp add ${name} ${env}-- ${helper}`;
    case "other":
      return variable ? `env ${variable} ${helper}` : helper;
  }
}
