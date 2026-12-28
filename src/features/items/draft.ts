import type { Canvas } from "../../ipc/types/Canvas";
import type { Screens } from "../../ipc/types/Screens";
import type { ItemDetails } from "../../ipc/types/ItemDetails";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Look } from "../../ipc/types/Look";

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

/** What the person chose of the look of this one, or nothing for a kind that has none. */
export const lookOf = (content: Draft["content"]): Look | undefined =>
  content.kind === "canvas" || content.kind === "page"
    ? undefined
    : (content.look ?? {});

/** Whether nothing is written in it but its title. */
export function isBlank(content: Draft["content"]) {
  switch (content.kind) {
    case "plan":
      return (
        !content.goal &&
        !content.approach &&
        !content.openQuestions &&
        content.decisions.length + content.steps.length === 0
      );
    case "canvas":
      return content.nodes.length === 0;
    case "page":
      return !content.html;
    default:
      return !content.text;
  }
}

export function draftOf({ title, content }: ItemDetails): Draft {
  if (content.kind !== "plan") return { title, content };
  const decisions = content.decisions.map((decision) => ({
    ...decision,
    title: decision.title ?? "",
  }));
  return { title, content: { ...content, decisions } };
}

/** What the core takes of a draft: without its blank rows, and with the last name while it has none. */
export function detailsOf(
  { title, content }: Draft,
  lastTitle: string,
): ItemDetails {
  const named = title.trim() || lastTitle;
  if (content.kind === "canvas")
    return { title: named, content: trimmedCanvas(content) };
  if (content.kind === "page")
    return {
      title: named,
      content: { ...content, html: content.html.trim() },
    };
  if (content.kind !== "plan")
    return {
      title: named,
      content: { ...content, text: content.text.trim() },
    };
  return {
    title: named,
    content: {
      ...content,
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

/** Without the blanks around each text, which the core cuts too. */
const trimmedCanvas = (canvas: CanvasDraft): CanvasDraft => ({
  ...canvas,
  nodes: canvas.nodes.map((node) => {
    if (node.type === "text" || node.type === "page")
      return { ...node, text: node.text.trim() };
    if (node.type === "group") return { ...node, label: node.label.trim() };
    if (node.type === "item") return node;
    return {
      ...node,
      name: node.name.trim(),
      stereotype: node.stereotype.trim(),
      fields: rowsOf(node.fields),
      methods: rowsOf(node.methods),
    };
  }),
  edges: canvas.edges.map((edge) => ({
    ...edge,
    label: edge.label.trim(),
    fromLabel: edge.fromLabel.trim(),
    toLabel: edge.toLabel.trim(),
  })),
});

/** The rows of a class or a table that say something. */
const rowsOf = (rows: readonly string[]) =>
  rows.map((row) => row.trim()).filter(Boolean);

const defaultName = /^scratch\d+$/;

/** Whether nobody has written anything in a scratch, nor given it a name. */
export const isUntouchedScratch = ({ title, content }: Draft) =>
  content.kind === "scratch" &&
  !content.text.trim() &&
  (!title.trim() || defaultName.test(title.trim()));

/** The name of the next scratch, which the person can change: "scratch1", or the first after it that is free. */
export function nextScratchName(items: readonly ItemSummary[]) {
  const taken = new Set(items.map(({ title }) => title));
  let number = 1;
  while (taken.has(`scratch${number}`)) number++;
  return `scratch${number}`;
}

/** The name of a copy: "Raft copy", or the first after it that is free. */
export function copyName(title: string, items: readonly ItemSummary[]) {
  const taken = new Set(items.map(({ title }) => title));
  for (let number = 1; ; number++) {
    const end = number === 1 ? " copy" : ` copy ${number}`;
    // A name has 120 characters at most.
    const name = [...title].slice(0, 120 - end.length).join("") + end;
    if (!taken.has(name)) return name;
  }
}

/** A new item of a kind, in its format and with nothing written in it. */
export function emptyDetails(title: string, kind: ItemKind): ItemDetails {
  switch (kind) {
    case "plan":
      return {
        title,
        content: {
          kind,
          goal: "",
          approach: "",
          decisions: [],
          steps: [],
          openQuestions: "",
        },
      };
    case "canvas":
      return {
        title,
        content: { kind, nodes: [], edges: [], background: "dots" },
      };
    case "document":
      return { title, content: { kind, text: "", screens: "headings" } };
    case "page":
      return { title, content: { kind, html: "" } };
    default:
      return { title, content: { kind, text: "" } };
  }
}
