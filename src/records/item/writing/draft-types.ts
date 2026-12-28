import type { Canvas } from "../../../ipc/types/canvas";
import type { Look } from "../../../ipc/types/look";
import type { Screens } from "../../../ipc/types/screens";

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
  readonly look?: Look;
}

export interface DocumentDraft {
  readonly kind: "document";
  readonly text: string;
  readonly screens: Screens;
  readonly look?: Look;
}

export interface CanvasDraft extends Canvas {
  readonly kind: "canvas";
}

/** A page of HTML, which is written as what it is made of. */
export interface PageDraft {
  readonly kind: "page";
  readonly html: string;
}

export interface ScratchDraft {
  readonly kind: "scratch";
  readonly text: string;
  readonly look?: Look;
}

export interface Draft {
  readonly title: string;
  readonly content:
    PlanDraft | DocumentDraft | CanvasDraft | PageDraft | ScratchDraft;
}
