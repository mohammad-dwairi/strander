import { memo } from "react";
import { Editor } from "../../components/editor/Editor";
import { Markdown } from "../../components/markdown/Markdown";
import { WritingField } from "../../components/WritingField";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Side } from "../../ipc/types/Side";
import { KindIcon } from "../items/KindIcon";
import { kindWords } from "../items/kindWords";
import type { Writings } from "../items/writings";
import styles from "./Board.module.css";
import { type Handle, type Point, sides } from "./geometry";
import { ShapeContent, type ShapePart } from "./ShapeContent";
import { shapeName } from "./shapes";
import { ItemContent, ItemWriting } from "./ItemContent";

export interface CardProps {
  readonly node: CanvasNode;
  /** Where it is among the others, from the bottom up. */
  readonly level: number;
  /** The item that it shows, or nothing when that is gone. */
  readonly item?: ItemSummary;
  readonly place: {
    readonly workspaceId: string;
    readonly projectId: string | null;
  };
  readonly writings: Writings;
  readonly isSelected: boolean;
  /** Whether an AI app at work has just added or changed it. */
  readonly isFresh: boolean;
  /** Whether nothing else is selected, so that the wheel scrolls its text. */
  readonly isAlone: boolean;
  /** Whether what it says is drawn, which only a card in sight and near enough needs. */
  readonly isDrawn: boolean;
  /** The side that a line is dragged to. */
  readonly target?: Side;
  /** Takes what is typed in it, while it is written. `most` is how long its text can be. */
  readonly editing?: {
    readonly onText: (text: string, part?: ShapePart) => void;
    readonly most: number;
    /** Where on the screen it was pressed for it, if it was. */
    readonly at?: Point;
  };
}

const handles: readonly (Handle & { readonly name: string })[] = [
  { name: "n", x: 0, y: -1 },
  { name: "e", x: 1, y: 0 },
  { name: "s", x: 0, y: 1 },
  { name: "w", x: -1, y: 0 },
  { name: "nw", x: -1, y: -1 },
  { name: "ne", x: 1, y: -1 },
  { name: "se", x: 1, y: 1 },
  { name: "sw", x: -1, y: 1 },
];
export const handleOf = (name: string): Handle =>
  handles.find((handle) => handle.name === name)!;

/** What a node is called where it is not seen. */
export function nameOf(node: CanvasNode, item?: ItemSummary) {
  switch (node.type) {
    case "text": {
      const [line] = node.text.split("\n");
      return line ? `Card: ${line.slice(0, 80)}` : "Empty card";
    }
    case "page": {
      const [line] = node.text.split("\n");
      const words = line.replace(/^#+\s+/, "");
      return words ? `Sheet: ${words.slice(0, 80)}` : "Empty sheet";
    }
    case "item": {
      if (!item) return "Item that is gone";
      const { one } = kindWords[item.kind];
      return `${one[0].toUpperCase()}${one.slice(1)}: ${item.title}`;
    }
    case "group":
      return node.label ? `Group: ${node.label}` : "Group";
    case "shape": {
      const kind = shapeName(node.shape);
      return node.name ? `${kind}: ${node.name.slice(0, 80)}` : kind;
    }
  }
}

/** A card or a group on the board. The board hears every press on it, and tells it what to show. */
export const Card = memo(function Card({
  node,
  level,
  item,
  place,
  writings,
  isSelected,
  isFresh,
  isAlone,
  isDrawn,
  target,
  editing,
}: CardProps) {
  const { id, type, x, y, width, height, colour } = node;
  const isGrowing =
    editing !== undefined && (type === "text" || type === "page");
  return (
    <div
      role="group"
      aria-label={nameOf(node, item)}
      tabIndex={0}
      data-part={id}
      data-type={type}
      data-colour={colour ?? undefined}
      data-selected={isSelected || undefined}
      data-agent={isFresh || undefined}
      data-editing={editing !== undefined || undefined}
      className={styles.node}
      style={{
        left: x,
        top: y,
        width,
        [isGrowing ? "minHeight" : "height"]: height,
        zIndex: editing ? 1000 : level,
      }}
    >
      {type === "item" && (
        <div className={styles.name}>
          {item && <KindIcon kind={item.kind} />}
          <span>{item?.title}</span>
        </div>
      )}
      {type === "group" && (node.label || editing) && (
        <div data-label className={styles.groupLabel}>
          {editing ? (
            <WritingField
              label="Name of the group"
              isLine
              value={node.label}
              onChange={(text) => editing.onText(text)}
              maxLength={Math.min(200, editing.most)}
              placeholder="Name"
              autoFocus
            />
          ) : (
            node.label
          )}
        </div>
      )}
      {type === "shape" && (
        <ShapeContent node={node} isDrawn={isDrawn} editing={editing} />
      )}
      {type === "page" && (
        <div
          className={styles.content}
          data-paper={node.paper}
          data-scrolls={(isAlone && !isGrowing) || undefined}
        >
          {isDrawn &&
            (editing ? (
              <Editor
                label="Sheet"
                text={node.text}
                onChange={(text) => editing.onText(text)}
                level={2}
                placeholder="Write, or press / to add something."
                maxLength={Math.min(50_000, editing.most)}
                hasScreens
                isPage
                startsAt={editing.at ?? "end"}
                autoFocus
              />
            ) : (
              node.text && <Markdown text={node.text} level={2} />
            ))}
        </div>
      )}
      {(type === "text" || type === "item") && isDrawn && (
        <div
          className={styles.content}
          data-scrolls={(isAlone && !isGrowing) || undefined}
        >
          {type === "text" &&
            (editing ? (
              <Editor
                label="Card"
                text={node.text}
                onChange={(text) => editing.onText(text)}
                level={2}
                placeholder="Write, or press / to add something."
                maxLength={Math.min(10_000, editing.most)}
                isInCard
                autoFocus
              />
            ) : (
              node.text && <Markdown text={node.text} level={2} />
            ))}
          {type === "item" &&
            (!item ? (
              <p className={styles.gone}>What this card showed was deleted.</p>
            ) : editing ? (
              <ItemWriting
                place={{ ...place, id: item.id }}
                writings={writings}
              />
            ) : (
              <ItemContent
                place={{ ...place, id: item.id }}
                writings={writings}
              />
            ))}
        </div>
      )}
      {!editing && (
        <>
          {handles.map(({ name }) => (
            <span key={name} data-handle={name} className={styles.handle} />
          ))}
          {sides.map((side) => (
            <span
              key={side}
              data-dot={side}
              data-target={side === target || undefined}
              className={styles.dot}
            />
          ))}
        </>
      )}
    </div>
  );
});
