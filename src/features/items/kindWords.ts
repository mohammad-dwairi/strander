import type { ItemKind } from "../../ipc/types/ItemKind";
import type { Section } from "../../ipc/types/Section";

export const kinds: readonly ItemKind[] = ["plan", "note"];

export const kindWords: Record<
  ItemKind,
  { readonly one: string; readonly many: string; readonly format: string }
> = {
  plan: { one: "plan", many: "Plans", format: "Plan format" },
  note: { one: "note", many: "Notes", format: "Note format" },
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
