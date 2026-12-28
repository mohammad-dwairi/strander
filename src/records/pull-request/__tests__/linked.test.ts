import { expect, it } from "vitest";
import type { Codebase } from "../../../ipc/types/codebase";
import { askedOf } from "../linked";

const codebase = (id: string, pullRequestsOf: string | null): Codebase => ({
  id,
  folder: "/code",
  createdAt: "2026-12-01T08:00:00Z",
  readsWorktrees: false,
  pullRequestsOf,
});

const link = (codebaseId: string, repository: string, number: number) => ({
  id: `${codebaseId} ${number}`,
  codebaseId,
  repository,
  number,
});

it("should ask about what is linked in each codebase that is turned on, once and the newest first", () => {
  const codebases = [
    codebase("shop", "acme/shop"),
    codebase("docs", null),
    codebase("moved", "acme/new"),
  ];
  const links = [
    link("shop", "acme/shop", 7),
    link("shop", "acme/shop", 12),
    link("shop", "acme/shop", 7),
    link("docs", "acme/docs", 1),
    link("moved", "acme/old", 2),
    link("gone", "acme/gone", 3),
  ];

  expect(askedOf(codebases, links)).toEqual([
    { codebaseId: "shop", numbers: [12, 7] },
  ]);
});

it("should ask about no more than the core takes", () => {
  const links = Array.from({ length: 150 }, (_, at) =>
    link("shop", "acme/shop", at + 1),
  );

  const [{ numbers }] = askedOf([codebase("shop", "acme/shop")], links);

  expect(numbers).toHaveLength(100);
  expect(numbers[0]).toBe(150);
});
