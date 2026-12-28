import type { Command, EditorState } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { useLayoutEffect, useRef } from "react";
import { IconButton } from "../Button";
import { Icon, type IconName } from "../Icon";
import { drawTable } from "../markdown/drawTable";
import { isDrawn, type TableLook } from "../markdown/tableLooks";
import { Menu, MenuItem, MenuLine, Submenu } from "../Menu";
import styles from "./Editor.module.css";
import { focusText } from "./focusText";
import { scaleOf } from "./scaleOf";
import {
  addColumn,
  addRow,
  type CellPlace,
  cellAt,
  chooseColumn,
  chosenIn,
  moveColumn,
  moveRow,
  removeColumn,
  removeRow,
  showTableAs,
  wordsOf,
} from "./table";

const looks: readonly {
  look: TableLook | null;
  name: string;
  icon: IconName;
}[] = [
  { look: null, name: "Table", icon: "table" },
  { look: "comparison", name: "Comparison", icon: "comparison" },
  { look: "bars", name: "Bars", icon: "bars" },
  { look: "line", name: "Line", icon: "curve" },
  { look: "numbers", name: "Key numbers", icon: "number" },
  { look: "phases", name: "Phases", icon: "phases" },
];

export interface ShowAsProps {
  readonly place: Pick<CellPlace, "table" | "at">;
  readonly run: (command: Command) => void;
}

/** What a table can be shown as with the numbers that it has. */
export function ShowAs({ place: { table, at }, run }: ShowAsProps) {
  const words = wordsOf(table);
  const now = table.attrs.look as TableLook | null;
  return (
    <Submenu icon={<Icon name="switch" />} name="Show as">
      {looks
        .filter(
          ({ look }) =>
            look === now || !isDrawn(look) || drawTable(look, words),
        )
        .map(({ look, name, icon }) => (
          <MenuItem
            key={name}
            icon={<Icon name={icon} />}
            name={name}
            isCurrent={look === now}
            onAction={() => run(showTableAs(at, look))}
          />
        ))}
    </Submenu>
  );
}

export interface TableMenuProps {
  readonly view: EditorView;
  readonly state: EditorState;
}

/** The button at the corner of the table that the cursor is in, with what can be done with it. ⇧F10 opens it too. */
export function TableMenu({ view, state }: TableMenuProps) {
  const place = cellAt(state.selection.$from);
  return place && <OfTable view={view} place={place} />;
}

function OfTable({
  view,
  place,
}: {
  readonly view: EditorView;
  readonly place: CellPlace;
}) {
  const corner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = corner.current!;
    const table = view.nodeDOM(place.at);
    if (!(table instanceof HTMLElement)) return;
    const put = () => {
      const page = element.offsetParent;
      if (!page) return;
      const [box, around] = [table, page].map((one) =>
        one.getBoundingClientRect(),
      );
      const scale = scaleOf(page);
      element.style.top = `${(box.top - around.top) / scale}px`;
      element.style.left = `${(box.right - around.left) / scale}px`;
    };
    put();
    // A chart that appears above the cells moves nothing else that would say so.
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(put);
    observer.observe(table);
    observer.observe(view.dom);
    return () => observer.disconnect();
  });

  const { table, row, column } = place;
  const width = table.child(0).childCount;
  const look = table.attrs.look as TableLook | null;
  const isTop =
    view.state.doc.nodeAt(place.at) === table &&
    view.state.doc.resolve(place.at).depth === 0;
  const run = (command: Command) => {
    command(view.state, view.dispatch);
  };
  const item = (name: string, icon: IconName, command: Command) => (
    <MenuItem
      key={name}
      icon={<Icon name={icon} />}
      name={name}
      onAction={() => run(command)}
    />
  );
  return (
    <div ref={corner} data-text-menu className={styles.corner}>
      <Menu
        label="Table"
        onOpenChange={(isOpen) => !isOpen && focusText(view)}
        trigger={<IconButton label="Table options" icon="more" />}
      >
        {isTop && <ShowAs place={place} run={run} />}
        {look === "comparison" &&
          column > 0 &&
          table.child(0).child(column).childCount > 0 &&
          item(
            column === chosenIn(table)
              ? "Take back this choice"
              : "Choose this option",
            "check",
            chooseColumn,
          )}
        {(isTop || look) && <MenuLine />}
        {row > 0 && item("Add row above", "up", addRow(0))}
        {item("Add row below", "down", addRow(1))}
        {item("Add column before", "left", addColumn(0))}
        {item("Add column after", "right", addColumn(1))}
        <MenuLine />
        {row > 1 && item("Move row up", "up", moveRow(-1))}
        {row > 0 &&
          row < table.childCount - 1 &&
          item("Move row down", "down", moveRow(1))}
        {column > 0 && item("Move column left", "left", moveColumn(-1))}
        {column < width - 1 &&
          item("Move column right", "right", moveColumn(1))}
        <MenuLine />
        {row > 0 && item("Delete row", "trash", removeRow)}
        {width > 1 && item("Delete column", "trash", removeColumn)}
      </Menu>
    </div>
  );
}
