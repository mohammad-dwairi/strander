import type { ItemKind } from "../../ipc/types/ItemKind";
import type { Section } from "../../ipc/types/Section";

/** What a project has, and what a workspace has of its own. */
export const projectKinds: readonly ItemKind[] = ["plan", "document"];
export const workspaceKinds: readonly ItemKind[] = ["document", "scratch"];

export const kindWords: Record<
  ItemKind,
  { readonly one: string; readonly many: string; readonly format: string }
> = {
  plan: { one: "plan", many: "Plans", format: "Plan format" },
  document: { one: "document", many: "Documents", format: "Document format" },
  scratch: { one: "scratch", many: "Scratches", format: "Scratch format" },
};

/** The house format's name for each section, wherever it stands. */
export const sectionWords: Record<Section, string> = {
  goal: "Goal",
  approach: "Approach",
  decisions: "Decisions",
  steps: "Steps",
  openQuestions: "Open questions",
  text: "Text",
};
