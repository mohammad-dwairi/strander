import type { Node } from "prosemirror-model";
import type { NodeView } from "prosemirror-view";
import { type ChartData, type ChartKind, readChart } from "../chart/readChart";
import markdown from "../markdown/Markdown.module.css";
import { isChart, type TableLook } from "../markdown/tableLooks";
import styles from "./Editor.module.css";
import { textsOf } from "./table";

/** A chart and where it is drawn. */
export interface DrawnChart {
  readonly kind: ChartKind;
  readonly data: ChartData;
}

/**
 * A table, whose cells are written where they are read. One that is shown as a chart is drawn as that, and has its cells
 * below it while the cursor is in them.
 */
export class TableView implements NodeView {
  readonly dom = document.createElement("div");
  readonly contentDOM = document.createElement("tbody");
  private readonly place = document.createElement("div");
  private readonly box = document.createElement("div");

  constructor(
    private node: Node,
    private readonly draw: (place: HTMLElement, chart?: DrawnChart) => void,
    enter: () => void,
  ) {
    this.dom.className = styles.table;
    this.box.className = markdown.table;
    this.place.contentEditable = "false";
    this.place.className = styles.chart;
    this.place.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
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
    const data = isChart(look)
      ? readChart(look, textsOf(this.node))
      : undefined;
    this.box.toggleAttribute("data-comparison", look === "comparison");
    this.dom.toggleAttribute("data-drawn", data !== undefined);
    this.draw(this.place, data && { kind: look as ChartKind, data });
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
