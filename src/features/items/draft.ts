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

export interface Draft {
  readonly title: string;
  readonly content: PlanDraft | NoteDraft;
}

export function draftOf({ title, content }: ItemDetails): Draft {
  if (content.kind === "note") return { title, content };
  const decisions = content.decisions.map((decision) => ({
    ...decision,
    title: decision.title ?? "",
  }));
  return { title, content: { ...content, decisions } };
}

/** What the core takes of a draft: without its blank rows, and with the last title while it has none. */
export function detailsOf(
  { title, content }: Draft,
  lastTitle: string,
): ItemDetails {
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

/** A new item of a kind, in its format and with nothing written in it. */
export function emptyDetails(title: string, kind: ItemKind): ItemDetails {
  return {
    title,
    content:
      kind === "note"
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
