import type { ItemKind } from "../../../ipc/types/item-kind";
import type { Section } from "../../../ipc/types/section";

/** What a project has. A workspace itself has scratches too. */
export const projectKinds: readonly ItemKind[] = [
  "plan",
  "document",
  "canvas",
  "page",
];

export const kindWords: Record<
  ItemKind,
  { readonly one: string; readonly many: string; readonly format: string }
> = {
  plan: { one: "plan", many: "Plans", format: "Plan format" },
  document: { one: "document", many: "Documents", format: "Document format" },
  canvas: { one: "canvas", many: "Canvases", format: "Canvas format" },
  page: { one: "page", many: "Pages", format: "Page format" },
  scratch: { one: "scratch", many: "Scratches", format: "Scratch format" },
};

/** What creates one is called "New" and this. A page is written elsewhere, so it comes from a file. */
export const newWords = (kind: ItemKind) =>
  kind === "page" ? "page from HTML file…" : kindWords[kind].one;

/** The house format's name for each section, wherever it stands. */
export const sectionWords: Record<Section, string> = {
  goal: "Goal",
  approach: "Approach",
  decisions: "Decisions",
  steps: "Steps",
  openQuestions: "Open questions",
  text: "Text",
  cards: "Cards",
};
