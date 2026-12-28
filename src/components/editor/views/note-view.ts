import type { Node } from "prosemirror-model";
import type { NodeView } from "prosemirror-view";
import type { IconName } from "../../controls";
import { type NoteKind, noteKinds } from "../../markdown";
import markdown from "../../markdown/markdown.module.css";

/** A note, with its sign, which React draws. One that is folded opens and closes by it, and that changes no text. */
export class NoteView implements NodeView {
  readonly dom = document.createElement("aside");
  readonly contentDOM = document.createElement("div");
  private readonly sign: HTMLElement;

  constructor(
    private readonly node: Node,
    private readonly draw: (place: HTMLElement, icon?: IconName) => void,
  ) {
    const { kind, fold } = node.attrs as { kind: NoteKind; fold: string };
    const { name, icon } = noteKinds[kind];
    this.dom.dataset.note = kind;
    this.dom.ariaLabel = name;
    if (fold) {
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      this.dom.dataset.fold = fold;
      this.show(button, fold === "+");
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () =>
        this.show(button, !this.dom.matches("[data-shown], [data-written]")),
      );
      this.sign = button;
    } else this.sign = document.createElement("span");
    this.sign.contentEditable = "false";
    this.sign.className = markdown.sign;
    this.dom.append(this.sign, this.contentDOM);
    draw(this.sign, fold ? "chevron-right" : icon);
  }

  private show(button: HTMLElement, isShown: boolean) {
    this.dom.toggleAttribute("data-shown", isShown);
    button.ariaExpanded = String(isShown);
    button.ariaLabel = "Show what is folded";
  }

  update(node: Node) {
    return node.sameMarkup(this.node);
  }

  /** What React draws in the sign is nothing that the person wrote. */
  ignoreMutation(change: MutationRecord | { type: "selection" }) {
    return (
      change.type !== "selection" && !this.contentDOM.contains(change.target)
    );
  }

  stopEvent({ target }: Event) {
    return this.sign.contains(target as globalThis.Node);
  }

  destroy() {
    this.draw(this.sign);
  }
}
