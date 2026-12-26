import type { ItemDetails } from "../../ipc/types/ItemDetails";
import type { ItemKind } from "../../ipc/types/ItemKind";

export interface DecisionDraft {
  readonly title: string;
  readonly why: string;
  readonly insteadOf: string;
}

/** What is typed in the sections of a plan, where a row can still be blank. */
export interface PlanDraft {
  readonly kind: "plan";
  readonly goal: string;
  readonly approach: string;
  readonly decisions: readonly DecisionDraft[];
  readonly steps: readonly string[];
  readonly openQuestions: string;
}

export interface NoteDraft {
  readonly kind: "note";
  readonly text: string;
}

/** A scratch is asked for no title: its first words are it. */
export interface ScratchDraft {
  readonly kind: "scratch";
  readonly text: string;
}

export interface Draft {
  readonly title: string;
  readonly content: PlanDraft | NoteDraft | ScratchDraft;
}

/** Whether nothing is written in it but its title. */
export const isBlank = (content: Draft["content"]) =>
  content.kind === "plan"
    ? !content.goal &&
      !content.approach &&
      !content.openQuestions &&
      content.decisions.length + content.steps.length === 0
    : !content.text;

export function draftOf({ title, content }: ItemDetails): Draft {
  if (content.kind !== "plan") return { title, content };
  const decisions = content.decisions.map((decision) => ({
    ...decision,
    title: decision.title ?? "",
  }));
  return { title, content: { ...content, decisions } };
}

const NO_WORDS = "Empty scratch";

/** The first line of a scratch that says something, as the core takes a title: in one line of 120 signs at most. */
function firstLineOf(text: string) {
  const line = text.trim().split("\n")[0].replace(/\s+/g, " ");
  // A cut inside an emoji would leave half a sign, which is no text.
  return (
    line
      .slice(0, 120)
      .replace(/[\ud800-\udbff]$/, "")
      .trim() || NO_WORDS
  );
}

/** What the core takes of a draft: without its blank rows, and with the last title while it has none. */
export function detailsOf(
  { title, content }: Draft,
  lastTitle: string,
): ItemDetails {
  if (content.kind === "scratch") {
    const text = content.text.trim();
    return { title: firstLineOf(text), content: { kind: "scratch", text } };
  }
  const named = title.trim() || lastTitle;
  if (content.kind === "note")
    return {
      title: named,
      content: { kind: "note", text: content.text.trim() },
    };
  return {
    title: named,
    content: {
      kind: "plan",
      goal: content.goal.trim(),
      approach: content.approach.trim(),
      decisions: content.decisions
        .map(({ title, why, insteadOf }) => ({
          title: title.trim() || null,
          why: why.trim(),
          insteadOf: insteadOf.trim(),
        }))
        .filter(({ title, why, insteadOf }) => title || why || insteadOf),
      steps: content.steps.map((step) => step.trim()).filter(Boolean),
      openQuestions: content.openQuestions.trim(),
    },
  };
}

/** A new scratch, which needs nothing from the person. */
export const emptyScratch: ItemDetails = {
  title: NO_WORDS,
  content: { kind: "scratch", text: "" },
};

/** A new item of a kind, in its format and with nothing written in it. */
export function emptyDetails(title: string, kind: ItemKind): ItemDetails {
  return {
    title,
    content:
      kind !== "plan"
        ? { kind, text: "" }
        : {
            kind,
            goal: "",
            approach: "",
            decisions: [],
            steps: [],
            openQuestions: "",
          },
  };
}
