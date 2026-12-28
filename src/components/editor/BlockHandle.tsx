import {
  type Command,
  type EditorState,
  NodeSelection,
  Selection,
} from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Menu, Popover } from "react-aria-components";
import { Icon, type IconName } from "../Icon";
import { MenuItem, MenuLine } from "../Menu";
import menu from "../Menu.module.css";
import { type Gap, gapsFor, isTextLine, type Unit, unitAt } from "./blocks";
import {
  addFact,
  changeNote,
  duplicateBlock,
  moveBlock,
  moveTo,
  removeBlock,
  turnInto,
  unbox,
  writeInBlock,
} from "./commands";
import styles from "./Editor.module.css";
import { focusText } from "./focusText";
import { ShowAs } from "./TableMenu";
import { factIn, noteKinds, type NoteKind } from "../markdown/boxes";
import { isBox, nodes } from "./schema";
import { toNumbers } from "./steps";
import { kindsFor, type Level } from "./kinds";
import { scaleOf } from "./scaleOf";

export interface BlockHandleProps {
  readonly view: EditorView;
  readonly state: EditorState;
  readonly level: Level;
}

const today = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

/** What can be done with a note, an answer or a step beside its words. */
function boxActions({
  at,
  node,
}: Unit): readonly { name: string; icon: IconName; command: Command }[] {
  if (node.type === nodes.step)
    return [
      {
        name: "Turn into numbered list",
        icon: "numbers",
        command: toNumbers(at),
      },
    ];
  if (!isBox(node)) return [];
  const plain = {
    name: "Turn into text",
    icon: "text",
    command: unbox(at),
  } as const;
  if (node.type === nodes.note) {
    const { fold, kind } = node.attrs;
    return [
      ...(["note", "tip", "warning"] satisfies NoteKind[])
        .filter((other) => other !== kind)
        .map((kind) => ({
          ...noteKinds[kind],
          command: changeNote(at, { kind }),
        })),
      fold
        ? {
            name: "Always open",
            icon: "chevron-down",
            command: changeNote(at, { fold: "" }),
          }
        : {
            name: "Fold",
            icon: "chevron-right",
            command: changeNote(at, { fold: "-" }),
          },
      plain,
    ];
  }
  const isThere = (name: string) =>
    node.lastChild!.children.some(({ textContent }) => {
      const fact = factIn(textContent);
      return fact && textContent.slice(0, fact.name) === name;
    });
  const confidence = {
    name: "Add confidence",
    icon: "target",
    command: addFact(at, "Confidence", "medium"),
  } as const;
  const day = {
    name: "Add decision date",
    icon: "clock",
    command: addFact(at, "Decided", today.format(new Date())),
  } as const;
  return [
    ...(isThere("Confidence:") ? [] : [confidence]),
    ...(isThere("Decided:") ? [] : [day]),
    plain,
  ];
}

/** How far the pointer goes until a press is a drag, in pixels. */
const SLACK = 4;
/** How near the edge of the page the pointer makes it scroll, in pixels. */
const EDGE = 48;

const boxOf = (view: EditorView, at: number) =>
  (view.nodeDOM(at) as Element | null)?.getBoundingClientRect?.();

/** The block that is beside the pointer, wherever it is in the width of the page. */
function unitBeside(view: EditorView, y: number): Unit | undefined {
  const { left, top, bottom } = view.dom.getBoundingClientRect();
  if (y < top || y > bottom) return undefined;
  // Far enough in that the words of an item are nearer than those around its list.
  const found = view.posAtCoords({
    left: left + 30 * scaleOf(view.dom),
    top: y,
  });
  if (!found) return undefined;
  const { doc } = view.state;
  const place = found.inside >= 0 ? found.inside : found.pos;
  const node = found.inside >= 0 ? doc.nodeAt(place) : null;
  if (node?.isAtom && doc.resolve(place).depth === 0)
    return { at: place, node };
  return unitAt(doc.resolve(found.pos));
}

/** The middle of the first line of a block. */
function middleOf(view: EditorView, { at, node }: Unit) {
  const box = boxOf(view, at);
  if (!box) return undefined;
  if (node.isAtom || node.type.spec.code)
    return box.top + Math.min(box.height / 2, 20 * scaleOf(view.dom));
  const { top, bottom } = view.coordsAtPos(
    Selection.near(view.state.doc.resolve(at + 1)).from,
  );
  return (top + bottom) / 2;
}

function scrollerOf(element: Element): Element | undefined {
  for (
    let around = element.parentElement;
    around;
    around = around.parentElement
  )
    if (getComputedStyle(around).overflowY === "auto") return around;
  return undefined;
}

/**
 * The handle beside the block that the pointer is on: a drag moves the block, and a press opens what else can be done
 * with it. By the keyboard Escape selects a block, and the keys for it move it.
 */
export function BlockHandle({ view, state, level }: BlockHandleProps) {
  const handle = useRef<HTMLButtonElement>(null);
  const [beside, setBeside] = useState<{ unit: Unit; top: number }>();
  const [isOpen, setOpen] = useState(false);
  const [line, setLine] = useState<{ top: number; left: number }>();
  const isDragged = line !== undefined;
  // What is typed changes the places of the blocks, and takes the handle away until the pointer moves again.
  const unit =
    beside && state.doc.nodeAt(beside.unit.at) === beside.unit.node
      ? beside.unit
      : undefined;

  useEffect(() => {
    // The menu is over the page, and is about the block that it was opened for.
    if (isOpen) return;
    const page = view.dom.parentElement!.parentElement!;
    function find(event: PointerEvent) {
      if (event.buttons > 0) return;
      const found = unitBeside(view, event.clientY);
      const middle = found && middleOf(view, found);
      if (!found || middle === undefined) return setBeside(undefined);
      const top = (middle - page.getBoundingClientRect().top) / scaleOf(page);
      setBeside((before) =>
        before?.unit.node === found.node &&
        before.unit.at === found.at &&
        before.top === top
          ? before
          : { unit: found, top },
      );
    }
    const leave = () => setBeside(undefined);
    page.addEventListener("pointermove", find);
    page.addEventListener("pointerleave", leave);
    return () => {
      page.removeEventListener("pointermove", find);
      page.removeEventListener("pointerleave", leave);
    };
  }, [view, isOpen]);

  /** Shows which block it is about. */
  function select({ at }: Unit) {
    const { doc, tr } = view.state;
    view.dispatch(tr.setSelection(NodeSelection.create(doc, at)));
  }

  /** Goes on writing in the block, which stays selected only when it holds no words. */
  function goOn() {
    writeInBlock(view.state, view.dispatch);
    focusText(view);
  }

  function open(unit: Unit) {
    select(unit);
    setOpen(true);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!unit || event.button !== 0) return;
    const button = event.currentTarget;
    const startedAt = event.clientY;
    const scroller = scrollerOf(view.dom);
    let y = startedAt;
    let gaps: readonly Gap[] | undefined;
    let target: Gap | undefined;
    let frame = 0;
    button.setPointerCapture(event.pointerId);

    /** Draws the line where the block would go, and scrolls near an edge. */
    function follow() {
      const page = button.offsetParent!.getBoundingClientRect();
      const scale = scaleOf(button.offsetParent);
      const lines = gaps!.flatMap((gap) => {
        const box = boxOf(view, gap.beside);
        return box ? [{ gap, y: box[gap.edge], left: box.left }] : [];
      });
      const nearest = lines.reduce((one, other) =>
        Math.abs(other.y - y) < Math.abs(one.y - y) ? other : one,
      );
      target = nearest.gap;
      const offset = nearest.gap.edge === "top" ? -5 : 5;
      setLine({
        top: (nearest.y - page.top) / scale + offset,
        left: (nearest.left - page.left) / scale,
      });
      if (scroller) {
        const { top, bottom } = scroller.getBoundingClientRect();
        const over =
          Math.min(0, y - top - EDGE) + Math.max(0, y - bottom + EDGE);
        scroller.scrollTop += over / 4;
      }
      frame = requestAnimationFrame(follow);
    }
    function onMove({ clientY }: PointerEvent) {
      y = clientY;
      if (gaps || Math.abs(y - startedAt) < SLACK) return;
      gaps = gapsFor(view.state.doc, unit!);
      select(unit!);
      follow();
    }
    function end(isDropped: boolean) {
      cancelAnimationFrame(frame);
      button.removeEventListener("pointermove", onMove);
      button.removeEventListener("pointerup", onUp);
      button.removeEventListener("lostpointercapture", onLost);
      window.removeEventListener("keydown", onKey, true);
      setLine(undefined);
      if (!gaps) {
        if (isDropped) open(unit!);
        return;
      }
      setBeside(undefined);
      if (isDropped && target)
        view.dispatch(moveTo(view.state, unit!, target.at));
      goOn();
    }
    const onUp = () => end(true);
    const onLost = () => end(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      end(false);
    };
    button.addEventListener("pointermove", onMove);
    button.addEventListener("pointerup", onUp);
    button.addEventListener("lostpointercapture", onLost);
    window.addEventListener("keydown", onKey, true);
  }

  if (!unit) return null;
  const isWords =
    isTextLine(unit.node.type) ||
    (unit.node.firstChild !== null && isTextLine(unit.node.firstChild.type));
  const close = () => {
    setOpen(false);
    goOn();
  };
  return (
    <>
      <button
        ref={handle}
        type="button"
        // The keyboard has keys of its own for all of it.
        tabIndex={-1}
        aria-label="Move or change this block"
        className={styles.handle}
        style={{ top: beside!.top }}
        data-dragged={isDragged || undefined}
        onPointerDown={onPointerDown}
        // The focus stays in the text.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          // A press by assistive technology has no pointer.
          if (event.detail === 0) open(unit);
        }}
      >
        <Icon name="grip" />
      </button>
      {line && <div className={styles.line} style={line} />}
      <Popover
        triggerRef={handle}
        isOpen={isOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen) close();
        }}
        placement="bottom start"
        className={menu.popover}
      >
        <Menu aria-label="Block" autoFocus="first" className={menu.menu}>
          {isWords &&
            kindsFor(level)
              .filter(({ isOnlyNew }) => !isOnlyNew)
              .map(({ id, name, icon }) => (
                <MenuItem
                  key={id}
                  icon={<Icon name={icon} />}
                  name={name}
                  onAction={() => {
                    const { doc, tr } = view.state;
                    const inside = Selection.near(doc.resolve(unit.at + 1));
                    view.dispatch(tr.setSelection(inside));
                    turnInto[id](view.state, view.dispatch);
                    close();
                  }}
                />
              ))}
          {boxActions(unit).map(({ name, icon, command }) => (
            <MenuItem
              key={name}
              icon={<Icon name={icon} />}
              name={name}
              onAction={() => {
                command(view.state, view.dispatch);
                setOpen(false);
                focusText(view);
              }}
            />
          ))}
          {unit.node.type === nodes.table && (
            <ShowAs
              place={{ table: unit.node, at: unit.at }}
              run={(command) => {
                command(view.state, view.dispatch);
                close();
              }}
            />
          )}
          {(isWords ||
            boxActions(unit).length > 0 ||
            unit.node.type === nodes.table) && <MenuLine />}
          <MenuItem
            icon={<Icon name="up" />}
            name="Move up"
            keysOf="moveBlockUp"
            onAction={() => {
              moveBlock(-1)(view.state, view.dispatch);
              close();
            }}
          />
          <MenuItem
            icon={<Icon name="down" />}
            name="Move down"
            keysOf="moveBlockDown"
            onAction={() => {
              moveBlock(1)(view.state, view.dispatch);
              close();
            }}
          />
          <MenuItem
            icon={<Icon name="copy" />}
            name="Duplicate"
            keysOf="duplicateBlock"
            onAction={() => {
              view.dispatch(duplicateBlock(view.state, unit));
              close();
            }}
          />
          <MenuItem
            icon={<Icon name="trash" />}
            name="Delete"
            onAction={() => {
              view.dispatch(removeBlock(view.state, unit));
              close();
            }}
          />
        </Menu>
      </Popover>
    </>
  );
}
