import { MenuItem } from "../../../components/controls";
import type { LineEnd } from "../../../ipc/types/line-end";
import type { Paper } from "../../../ipc/types/paper";
import { colour, colourOf, colours, onPaper } from "../../../records/canvas";
import styles from "../controls/controls.module.css";
import type { BoardActions } from "./board-actions";

/** The colours, as items of a menu, for all that is selected. */
export function colourItems({ canvas, selected, onChange }: BoardActions) {
  const now = colourOf(canvas, selected);
  return [{ id: null, name: "None" }, ...colours].map(({ id, name }) => (
    <MenuItem
      key={name}
      icon={<span data-colour={id ?? undefined} className={styles.swatch} />}
      name={name}
      isCurrent={now === id}
      onAction={() => onChange(colour(canvas, selected, id))}
    />
  ));
}

const papers: readonly { readonly id: Paper; readonly name: string }[] = [
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
];

/** The papers, as items of a menu, when pages alone are selected. */
export function paperItems({ canvas, selected, onChange }: BoardActions) {
  const chosen = [...canvas.nodes, ...canvas.edges].filter(({ id }) =>
    selected.has(id),
  );
  const now = chosen.map((part) =>
    "type" in part && part.type === "page" ? part.paper : undefined,
  );
  if (now.length === 0 || now.includes(undefined)) return undefined;
  return papers.map(({ id, name }) => (
    <MenuItem
      key={id}
      name={name}
      isCurrent={now.every((paper) => paper === id)}
      onAction={() => onChange(onPaper(canvas, selected, id))}
    />
  ));
}

export const ways: readonly {
  readonly name: string;
  readonly fromEnd: LineEnd;
  readonly toEnd: LineEnd;
}[] = [
  { name: "No arrow", fromEnd: "none", toEnd: "none" },
  { name: "One way", fromEnd: "none", toEnd: "arrow" },
  { name: "Both ways", fromEnd: "arrow", toEnd: "arrow" },
];
