import { load } from "js-yaml";
import { describe, expect, it } from "vitest";

const sources = import.meta.glob<string>("../.github/workflows/*.{yml,yaml}", {
  query: "?raw",
  import: "default",
  eager: true,
});
const workflows = Object.entries(sources).map(([file, source]) => ({
  file,
  source,
}));

describe("the workflows", () => {
  it("should be found", () => {
    expect(workflows).not.toHaveLength(0);
  });

  it.each(workflows)(
    "should pin every action of $file to a commit, with its tag in a comment",
    ({ source }) => {
      const uses = source
        .split("\n")
        .filter((line) => /^\s*(- )?uses:/.test(line));

      expect(uses).not.toHaveLength(0);
      for (const line of uses)
        expect(line).toMatch(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\S+$/);
    },
  );

  it.each(workflows)(
    "should let $file read the contents alone, and give it no secret",
    ({ source }) => {
      const workflow = load(source) as {
        permissions?: unknown;
        jobs: Record<string, { permissions?: unknown }>;
      };

      expect(workflow.permissions).toEqual({ contents: "read" });
      for (const job of Object.values(workflow.jobs))
        expect(job.permissions).toBeUndefined();
      expect(source).not.toMatch(/\bsecrets\b/i);
    },
  );
});
