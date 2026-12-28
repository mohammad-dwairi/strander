import type { Node } from "prosemirror-model";
import type { NodeView } from "prosemirror-view";
import type { ReactNode } from "react";
import { drawTable } from "../markdown/drawTable";
import markdown from "../markdown/Markdown.module.css";
import { isDrawn, type TableLook } from "../markdown/tableLooks";
import styles from "./Editor.module.css";
import { wordsOf } from "./table";

/** What is drawn in the place of a table. */
export interface DrawnTable {
  readonly table: ReactNode;
}

/**
 * A table, whose cells are written where they are read. One that is shown as something else, such as a chart, is drawn as that, and has its cells
 * below it while the cursor is in them.
 */
export class TableView implements NodeView {
  readonly dom = document.createElement("div");
  readonly contentDOM = document.createElement("tbody");
  private readonly place = document.createElement("div");
  private readonly box = document.createElement("div");

  constructor(
    private node: Node,
    private readonly draw: (place: HTMLElement, drawn?: DrawnTable) => void,
    enter: () => void,
  ) {
    this.dom.className = styles.table;
    this.box.className = markdown.table;
    this.place.contentEditable = "false";
    this.place.className = styles.chart;
    this.place.addEventListener("mousedown", (event) => {
      // What it leads to is opened with a press of its own.
      const isControl = (event.target as Element).closest("button");
      if (event.button !== 0 || isControl) return;
      event.preventDefault();
      enter();
    });
    const table = document.createElement("table");
    table.append(this.contentDOM);
    this.box.append(table);
    this.dom.append(this.place, this.box);
    this.show();
  }

  private show() {
    const look = this.node.attrs.look as TableLook | null;
    const table = isDrawn(look)
      ? drawTable(look, wordsOf(this.node))
      : undefined;
    this.box.toggleAttribute("data-comparison", look === "comparison");
    this.dom.toggleAttribute("data-drawn", table !== undefined);
    this.draw(this.place, table && { table });
  }

  update(node: Node) {
    if (node.type !== this.node.type) return false;
    const isSame = node.eq(this.node);
    this.node = node;
    if (!isSame) this.show();
    return true;
  }

  /** What React draws in its place is nothing that the person wrote. */
  ignoreMutation(change: MutationRecord | { type: "selection" }) {
    return (
      change.type !== "selection" && !this.contentDOM.contains(change.target)
    );
  }

  stopEvent({ target }: Event) {
    return this.place.contains(target as globalThis.Node);
  }

  destroy() {
    this.draw(this.place);
  }
}
