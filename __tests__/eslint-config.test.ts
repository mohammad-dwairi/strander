// @vitest-environment node
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

/** The rules that `code` breaks as the file `path`. */
async function broken(path: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath: path });
  return result.messages.map((message) => message.ruleId);
}

const imports = "no-restricted-imports";

describe("the import rules", () => {
  it.each([
    ["src/components/Icon.tsx", "../features/projects/queries"],
    ["src/components/Icon.tsx", "../ipc/commands"],
    ["src/components/Icon.tsx", "@tanstack/react-query"],
    ["src/features/projects/Today.tsx", "../../ipc/commands"],
    ["src/features/projects/Today.tsx", "../../app/App"],
    ["src/features/projects/queries.ts", "@tauri-apps/api/core"],
    ["src/app/App.tsx", "@tauri-apps/api/core"],
    ["src/ipc/commands.ts", "@tauri-apps/api/event"],
    ["src/ipc/commands.ts", "../app/App"],
  ])("should refuse in %s an import of %s", async (path, source) => {
    expect(await broken(path, `import "${source}";`)).toContain(imports);
  });

  it.each([
    ["src/features/projects/queries.ts", "../../ipc/commands"],
    ["src/features/projects/Today.tsx", "../../ipc/types/Project"],
    ["src/features/projects/Today.tsx", "../../components/Icon"],
    ["src/ipc/commands.ts", "@tauri-apps/api/core"],
  ])("should allow in %s an import of %s", async (path, source) => {
    expect(await broken(path, `import "${source}";`)).toEqual([]);
  });

  it("should refuse a dynamic import and raw HTML", async () => {
    const path = "src/app/App.tsx";
    const syntax = "no-restricted-syntax";

    expect(await broken(path, `import("x");`)).toContain(syntax);
    expect(
      await broken(
        path,
        `export const a = <p dangerouslySetInnerHTML={{ __html: "" }} />;`,
      ),
    ).toContain(syntax);
  });
});
