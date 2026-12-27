import {
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { v7 as newId } from "uuid";
import { PickDialog } from "../../components/PickDialog";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Paper } from "../../ipc/types/Paper";
import type { Side } from "../../ipc/types/Side";
import { itemDragType } from "../items/itemDragType";
import { KindIcon } from "../items/KindIcon";
import type { Writings } from "../items/writings";
import styles from "./Board.module.css";
import {
  around,
  change,
  changeEdge,
  connect,
  copyOf,
  firstSize,
  freeSpot,
  openSpot,
  hasRoomFor,
  type Ids,
  type Parts,
  isGroup,
  join,
  leastSize,
  grown,
  lineBetween,
  lengthOf,
  emptyShape,
  usualEnds,
  MOST_EDGES,
  MOST_TEXT,
  move,
  pick,
  putNode,
  remove,
  textLength,
  toFront,
  withContents,
} from "./boardState";
import { BoardMenu, type BoardActions } from "./BoardMenu";
import { Card, handleOf, nameOf } from "./Card";
import { DiagramDialog } from "./DiagramDialog";
import { sequenceCard } from "./mermaid/sequenceCard";
import { isDiagram, readDiagram } from "./mermaid/read";
import { DiagramError, isSequence } from "../../components/diagram/source";
import { arranged, tidied } from "./layout";
import { type ShapePart, written } from "./ShapeContent";
import { fitted, isBare } from "./shapes";
import type { Shape } from "../../ipc/types/Shape";
import { SelectionBar, Tools, ViewControls } from "./Controls";
import {
  type Box,
  boundsOf,
  boxBetween,
  doTouch,
  shiftsOf,
  GRID,
  type Guide,
  isWithin,
  nearestSide,
  opposite,
  type Point,
  pointOn,
  resized,
  snapMoved,
  toGrid,
} from "./geometry";
import { Curve, EndLabels, Line, LineLabel, middleOfLine } from "./Lines";
import {
  isMaking,
  letterOf,
  type Made,
  tipOf,
  type Tool,
  toolOfKey,
} from "./tools";
import { track } from "./track";
import { lastCopied, rememberCopied } from "./clipboard";
import { useHistory } from "./useHistory";
import { inSight, useView, type View } from "./useView";

export interface BoardProps {
  /** The canvas itself, and where the items on it are too. */
  readonly place: {
    readonly workspaceId: string;
    readonly projectId: string | null;
    readonly id: string;
  };
  readonly canvas: Canvas;
  /** The nodes that an AI app at work has just added or changed. */
  readonly fresh: ReadonlySet<string>;
  readonly onChange: (canvas: Canvas) => void;
  /** What a card can show: every plan, document and canvas of the place. */
  readonly items: readonly ItemSummary[];
  readonly writings: Writings;
  readonly onOpen: (itemId: string) => void;
  /** Shows a page over the whole screen. */
  readonly onPresent: (pageId: string) => void;
}

/** The end of a line that is dragged, and the one that stays. */
interface LooseLine {
  readonly from: { readonly id: string; readonly side: Side };
  readonly to: Point;
  /** The node that the pointer is on, and the side that is nearest. */
  readonly over?: { readonly id: string; readonly side: Side };
  /** A line that is there already, and which end of it is dragged. */
  readonly edge?: { readonly id: string; readonly end: "from" | "to" };
}

/** What is on screen while the pointer drags. Nothing of it is kept until it is let go. */
interface Live {
  readonly canvas?: Canvas;
  readonly guides?: readonly Guide[];
  readonly frame?: Box;
  readonly line?: LooseLine;
  readonly isPanning?: boolean;
}

/** Where something new goes, and the loose line that it is joined to. */
export interface Spot {
  /** Anywhere that is free and in sight when it is not said. */
  readonly at?: Point;
  /** How large it was drawn, for what is not as large as it is made. */
  readonly box?: Box;
  readonly line?: LooseLine;
}

const NONE: Ids = new Set();
const still: Live = {};

const partOf = (target: EventTarget) =>
  (target as Element).closest<HTMLElement | SVGElement>("[data-part]");
const isWriting = (target: EventTarget) =>
  (target as Element).closest("[data-editing]") !== null;

/** Where on the screen the cursor of a text of the board is, unless words are selected. */
function cursorIn(board: HTMLElement): DOMRect | undefined {
  const selection = getSelection();
  const { focusNode, isCollapsed } = selection ?? {};
  if (!focusNode || !isCollapsed || !board.contains(focusNode))
    return undefined;
  const around =
    focusNode instanceof Element ? focusNode : focusNode.parentElement!;
  if (!isWriting(around)) return undefined;
  // In an empty line the cursor has no box of its own.
  const [box] = selection!.getRangeAt(0).getClientRects?.() ?? [];
  return box ?? around.getBoundingClientRect();
}

/** The room that the cursor keeps to the edges of the board, and to the tools at its lower one. */
const ROOM = { side: 24, top: 24, bottom: 80 };

/** The same view, or one where the cursor is in sight too. */
function keepInSight(view: View, cursor: DOMRect, board: HTMLElement): View {
  const { left, top, right, bottom, width } = board.getBoundingClientRect();
  if (width === 0) return view;
  const by = (over: number, under: number) =>
    over > 0 ? over : Math.min(0, under);
  const x = by(
    left + ROOM.side - cursor.left,
    right - ROOM.side - cursor.right,
  );
  const y = by(
    top + ROOM.top - cursor.top,
    bottom - ROOM.bottom - cursor.bottom,
  );
  return x === 0 && y === 0 ? view : { ...view, x: view.x + x, y: view.y + y };
}

/**
 * A board without edges, with cards, groups around them and lines between them. The pointer and the keys do on it what
 * they do on a canvas of Obsidian.
 */
export function Board({
  place,
  canvas: saved,
  fresh,
  onChange,
  items,
  writings,
  onOpen,
  onPresent,
}: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const isSpace = useRef(false);
  /** The same, for the look of the pointer. */
  const [isSpaceHeld, setSpaceHeld] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [isShapesOpen, setShapesOpen] = useState(false);
  /** Whether the text that is written has use for the key that was pressed. */
  const isForText = useRef(false);
  /** Whether the focus moves by the key for it. */
  const isTabbing = useRef(false);
  /** Whether the last thing that was pressed is a key. */
  const isByKey = useRef(false);
  const [live, setLive] = useState(still);
  const [chosen, setChosen] = useState(NONE);
  const [editingId, setEditing] = useState<string>();
  /** Where on the screen the text that is written was pressed for it. */
  const [editingAt, setEditingAt] = useState<Point>();
  /** The end of the line whose label there is written, and nothing for the label in its middle. */
  const [editingEnd, setEditingEnd] = useState<"from" | "to">();
  const [isDescribing, setDescribing] = useState(false);
  const [menu, setMenu] = useState<{ at: Point; spot: Spot }>();
  const [picking, setPicking] = useState<Spot>();
  const [isFull, setFull] = useState(false);
  const history = useHistory(saved, onChange);
  const { view, setView, size, show, zoom } = useView(
    place.id,
    board,
    boundsOf(saved.nodes),
    isSpace,
  );

  const canvas = live.canvas ?? saved;
  const { nodes, edges } = canvas;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const shifts = shiftsOf(canvas);
  // What was undone, or deleted elsewhere, is not chosen any more.
  const selected: Ids = new Set(
    [...nodes, ...edges].map(({ id }) => id).filter((id) => chosen.has(id)),
  );
  const selectedNodes = nodes.filter(({ id }) => selected.has(id));
  const itemOf = (node?: CanvasNode) =>
    node?.type === "item"
      ? items.find(({ id }) => id === node.itemId)
      : undefined;
  const seen = inSight(view, size);
  const isSeen = (box: Box) =>
    size.width === 0 ||
    doTouch(box, {
      x: seen.x - seen.width / 4,
      y: seen.y - seen.height / 4,
      width: seen.width * 1.5,
      height: seen.height * 1.5,
    });

  // From farther away a text is a grey line, and hundreds of them make every move slow.
  const isReadable = view.scale >= 0.2;

  const commit = (next: Canvas, part?: string) => {
    setFull(false);
    history.commit(next, part);
  };
  /** Puts more on the board, unless that is more than a canvas holds. */
  const grow = (some: Parts, next: (canvas: Canvas) => Canvas) => {
    if (!hasRoomFor(saved, some)) return setFull(true);
    commit(next(join(saved, some)));
    setChosen(new Set(some.nodes.map(({ id }) => id)));
    focusLater(() => focusPart(some.nodes[0].id));
  };
  /** Moves the focus in the frame after the next, once what closes has given it back to what opened it. */
  const focusLater = (focus: () => void) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const { activeElement } = document;
        if (!activeElement || !isWriting(activeElement)) focus();
      }),
    );
  const focusBoard = () => board.current?.focus({ preventScroll: true });
  /** Takes a step back or forth. What had the focus can go with it, and the keys have to work on after it. */
  const go = (step: () => void) => {
    setFull(false);
    step();
    focusBoard();
  };
  const undo = history.undo && (() => go(history.undo!));
  const redo = history.redo && (() => go(history.redo!));

  const pointAt = (event: { clientX: number; clientY: number }): Point => {
    const { left, top } = board.current!.getBoundingClientRect();
    return {
      x: (event.clientX - left - view.x) / view.scale,
      y: (event.clientY - top - view.y) / view.scale,
    };
  };

  /** Starts to write in a part, with the cursor at a place of the screen or at the end. */
  const startIn = (id?: string, at?: Point) => {
    setEditingAt(at);
    setEditing(id);
  };

  /** Puts a node on the board: around its spot, or where the loose line ends. */
  const put = (
    node:
      | { type: "text"; text: string }
      | { type: "page"; text: string; paper: Paper }
      | { type: "item"; itemId: string }
      | { type: "group"; label: string }
      | ReturnType<typeof emptyShape>,
    { at, box, line }: Spot,
  ) => {
    const first = node.type === "shape" ? fitted(node) : firstSize[node.type];
    const { x: leastWidth, y: leastHeight } =
      node.type === "shape"
        ? { x: first.width, y: first.height }
        : leastSize(node);
    const width = box ? Math.max(leastWidth, toGrid(box.width)) : first.width;
    const height = box
      ? Math.max(leastHeight, toGrid(box.height))
      : first.height;
    const side = line && opposite(line.from.side);
    const meets = side
      ? pointOn({ x: 0, y: 0, width, height }, side)
      : // A page starts at the pointer, because all of it is seldom in sight.
        { x: width / 2, y: node.type === "page" ? 2 * GRID : height / 2 };
    const spot = box
      ? { x: toGrid(box.x), y: toGrid(box.y) }
      : at
        ? freeSpot(nodes, {
            x: toGrid(at.x - meets.x),
            y: toGrid(at.y - meets.y),
          })
        : openSpot(
            nodes,
            // The start of a page has to be in sight, and it can go on below.
            { width, height: Math.min(height, toGrid(seen.height * 0.7)) },
            seen,
          );
    const id = newId();
    const created = {
      ...node,
      id,
      ...spot,
      width,
      height,
      colour: null,
    } as CanvasNode;
    grow({ nodes: [created], edges: [] }, (canvas) =>
      line && side
        ? {
            ...canvas,
            edges: [
              ...canvas.edges,
              {
                ...lineBetween(
                  newId(),
                  [line.from.id, line.from.side],
                  [id, side],
                ),
                ...usualEnds(byId.get(line.from.id), created),
              },
            ],
          }
        : canvas,
    );
    return id;
  };
  const write = (spot: Spot) => startIn(put({ type: "text", text: "" }, spot));
  const newPage = (spot: Spot) => {
    // On the paper of the page that was in use last.
    const last = nodes.findLast((node) => node.type === "page");
    const paper = last?.paper ?? "dark";
    startIn(put({ type: "page", text: "", paper }, spot));
  };

  const addShape = (shape: Shape, spot: Spot) => {
    const id = put(emptyShape(shape), spot);
    if (!isBare(shape)) startIn(id);
  };
  const newGroup = (spot: Spot) =>
    startIn(put({ type: "group", label: "" }, spot));
  /** Makes what the tool is for, and gives the pointer back to choose and to move. */
  const make = (made: Made, spot: Spot) => {
    setTool("select");
    if (made === "card") write(spot);
    else if (made === "page") newPage(spot);
    else if (made === "group") newGroup(spot);
    else addShape(made, spot);
  };
  const choose = (tool: Tool) => {
    setTool(tool);
    setEditing(undefined);
    if (isMaking(tool)) setChosen(NONE);
    focusBoard();
    focusLater(focusBoard);
  };
  /** Puts a diagram that was read of a text where there is room for it. */
  const addDiagram = (diagram: Parts) => {
    const box = boundsOf(diagram.nodes)!;
    const { x, y } = openSpot(nodes, box, seen);
    const by = { x: x - box.x, y: y - box.y };
    grow(
      {
        ...move(diagram, new Set(diagram.nodes.map(({ id }) => id)), by),
      },
      (canvas) => canvas,
    );
    if (hasRoomFor(saved, diagram)) show({ ...box, x, y });
  };
  /** Puts what a text says on the board, and throws a `DiagramError` when it is no diagram. */
  const describe = (text: string) => {
    if (!isSequence(text)) return addDiagram(readDiagram(text));
    const { width, height, text: own } = sequenceCard(text);
    const spot = openSpot(nodes, { width, height }, seen);
    const node = {
      type: "text",
      id: newId(),
      ...spot,
      width,
      height,
      colour: null,
      text: own,
    } as const;
    grow({ nodes: [node], edges: [] }, (canvas) => canvas);
    show({ ...spot, width, height });
  };

  const canEdit = (id: string) => {
    const node = byId.get(id);
    if (node?.type === "shape") return !isBare(node.shape);
    if (node?.type !== "item") return true;
    const kind = itemOf(node)?.kind;
    return kind === "plan" || kind === "document";
  };
  const edit = (id: string, end?: "from" | "to", at?: Point) => {
    const node = byId.get(id);
    setEditingEnd(end);
    if (canEdit(id)) {
      setChosen(new Set([id]));
      startIn(id, at);
    } else if (node?.type === "item" && itemOf(node)) onOpen(node.itemId);
  };
  const showDots = () =>
    commit({
      ...saved,
      background: saved.background === "dots" ? "plain" : "dots",
    });
  const stopEditing = () => {
    if (editingId === undefined) return;
    setEditing(undefined);
    focusPart(editingId);
  };
  const focusPart = (id: string) =>
    board.current
      ?.querySelector<HTMLElement>(`[data-part="${id}"][tabindex]`)
      ?.focus({ preventScroll: true });

  const removeAll = () => {
    if (selected.size === 0) return;
    commit(remove(saved, selected));
    setEditing(undefined);
    focusBoard();
  };
  const duplicate = () => {
    if (selectedNodes.length === 0) return;
    const by = { x: 2 * GRID, y: 2 * GRID };
    grow(copyOf(pick(saved, selected), by, newId), (canvas) => canvas);
  };
  const group = () => {
    const box = around(selectedNodes);
    if (!box) return;
    const id = newId();
    const node = {
      type: "group",
      id,
      ...box,
      colour: null,
      label: "",
    } as const;
    grow({ nodes: [node], edges: [] }, (canvas) => canvas);
    startIn(id);
  };

  const actions: BoardActions = {
    canvas: saved,
    selected,
    canEdit,
    itemOf,
    onChange: commit,
    onEdit: edit,
    onOpen,
    onWrite: write,
    onNewPage: newPage,
    onPresent,
    onDots: showDots,
    onPick: setPicking,
    onGroup: group,
    onShape: addShape,
    onDescribe: () => setDescribing(true),
    onTidy:
      arranged(saved, selected).size > 1
        ? () => commit(tidied(saved, selected))
        : undefined,
    onNewGroup: newGroup,
    onConnect: () => {
      const [from, to] = selectedNodes;
      const next = connect(saved, newId(), from, to);
      if (next.edges.length > MOST_EDGES) setFull(true);
      else commit(next);
    },
    onDuplicate: duplicate,
    onRemove: removeAll,
    onShowSelected: () => show(boundsOf(selectedBoxes())),
    onShowAll: () => show(boundsOf(saved.nodes)),
    onUndo: undo,
    onRedo: redo,
  };

  /** The boxes of what is selected. Of a line it is the box between its two ends. */
  function selectedBoxes(): Box[] {
    const lines = edges.filter(({ id }) => selected.has(id));
    return [
      ...selectedNodes,
      ...lines.map((edge) =>
        boxBetween(
          pointOn(byId.get(edge.fromNode)!, edge.fromSide),
          pointOn(byId.get(edge.toNode)!, edge.toSide),
        ),
      ),
    ];
  }

  // --- The pointer

  /** Whether it is about a menu or a dialog over the board, which React tells the board of too. */
  const isElsewhere = ({ target }: { readonly target: EventTarget }) =>
    !board.current!.contains(target as Node);

  const pan = (event: PointerEvent) => {
    event.preventDefault();
    const from = view;
    setLive({ isPanning: true });
    track(event, {
      onMove: (_, { x, y }) =>
        setView((view) => ({ ...view, x: from.x + x, y: from.y + y })),
      onEnd: () => setLive(still),
    });
  };

  const frame = (event: PointerEvent) => {
    const from = pointAt(event);
    const before = event.shiftKey ? selected : NONE;
    const isAdding = event.shiftKey;
    track(event, {
      onMove: (event) => {
        const frame = boxBetween(from, pointAt(event));
        const caught = nodes.filter((node) =>
          isGroup(node) ? isWithin(node, frame) : doTouch(node, frame),
        );
        setChosen(new Set([...before, ...caught.map(({ id }) => id)]));
        setLive({ frame });
      },
      onPress: () => {
        if (!isAdding) setChosen(NONE);
      },
      onEnd: () => setLive(still),
    });
  };

  /** Makes something where the pointer is pressed, or as large as it is dragged. */
  const lay = (event: PointerEvent, made: Made) => {
    const at = pointAt(event);
    let box: Box | undefined;
    track(event, {
      onMove: (event) => {
        box = boxBetween(at, pointAt(event));
        setLive({ frame: box });
      },
      onDrop: () => make(made, { box }),
      onPress: () => make(made, { at }),
      onEnd: () => setLive(still),
    });
  };

  const drag = (event: PointerEvent, id: string) => {
    const wasSelected = selected.has(id);
    const { shiftKey } = event;
    const ids: Ids = wasSelected
      ? selected
      : new Set(shiftKey ? [...selected, id] : [id]);
    if (!wasSelected) setChosen(ids);
    let start:
      | { canvas: Canvas; moving: Ids; box: Box; others: Box[]; chosen: Ids }
      | undefined;
    let next: Canvas | undefined;
    const begin = (isCopy: boolean) => {
      let canvas = saved;
      let chosen = ids;
      if (isCopy) {
        const copy = copyOf(pick(saved, ids), { x: 0, y: 0 }, newId);
        if (hasRoomFor(saved, copy)) {
          canvas = join(saved, copy);
          chosen = new Set(copy.nodes.map(({ id }) => id));
        } else setFull(true);
      }
      const moving = withContents(canvas.nodes, chosen);
      const box = boundsOf(canvas.nodes.filter(({ id }) => moving.has(id)))!;
      const others = canvas.nodes.filter(
        (node) => !moving.has(node.id) && isSeen(node) && !isWithin(box, node),
      );
      return { canvas, moving, box, others, chosen };
    };
    track(event, {
      onMove: (event, by) => {
        start ??= begin(event.altKey);
        const { box, others, canvas, moving } = start;
        const isAcross = Math.abs(by.x) >= Math.abs(by.y);
        const moved = {
          ...box,
          x: box.x + (event.shiftKey && !isAcross ? 0 : by.x / view.scale),
          y: box.y + (event.shiftKey && isAcross ? 0 : by.y / view.scale),
        };
        const snapped = isSpace.current
          ? { box: moved, guides: [] }
          : snapMoved(moved, others, 6 / view.scale);
        next = move(canvas, moving, {
          x: event.shiftKey && !isAcross ? 0 : snapped.box.x - box.x,
          y: event.shiftKey && isAcross ? 0 : snapped.box.y - box.y,
        });
        setLive({ canvas: next, guides: snapped.guides });
      },
      onDrop: () => {
        if (!start || !next) return;
        commit(toFront(next, start.moving));
        setChosen(start.chosen);
      },
      onPress: () => {
        if (shiftKey && wasSelected)
          setChosen(new Set([...selected].filter((other) => other !== id)));
        else if (!shiftKey) setChosen(new Set([id]));
      },
      onEnd: () => setLive(still),
    });
  };

  const resize = (event: PointerEvent, id: string, name: string) => {
    const node = byId.get(id)!;
    const handle = handleOf(name);
    const others = nodes.filter((other) => other !== node && isSeen(other));
    let next: Canvas | undefined;
    setChosen(new Set([id]));
    track(event, {
      onMove: (_event, by) => {
        const { box, guides } = resized(
          node,
          handle,
          { x: by.x / view.scale, y: by.y / view.scale },
          leastSize(node),
          isSpace.current ? undefined : { others, reach: 6 / view.scale },
        );
        const { x, y, width, height } = box;
        next = putNode(saved, id, { x, y, width, height });
        setLive({ canvas: next, guides });
      },
      onDrop: () => next && commit(next),
      onEnd: () => setLive(still),
    });
  };

  /** Drags a new line out of a side, or an end of one that is there. */
  const draw = (event: PointerEvent, line: Omit<LooseLine, "to" | "over">) => {
    let loose: LooseLine | undefined;
    let isMenu = false;
    track(event, {
      onMove: (event) => {
        const to = pointAt(event);
        const under = document
          .elementsFromPoint(event.clientX, event.clientY)
          .map((element) => byId.get(partOf(element)?.dataset.part ?? ""))
          .find(
            (node) =>
              node &&
              node.id !== line.from.id &&
              // A line to what is around its own start says nothing.
              !(isGroup(node) && isWithin(byId.get(line.from.id)!, node)),
          );
        const over = under && { id: under.id, side: nearestSide(under, to) };
        loose = { ...line, to, over };
        setLive({ line: loose });
      },
      onDrop: (event) => {
        if (!loose) return;
        setTool("select");
        const { edge, over, from } = loose;
        if (edge)
          commit(
            over
              ? changeEdge(
                  saved,
                  edge.id,
                  edge.end === "to"
                    ? { toNode: over.id, toSide: over.side, bends: [] }
                    : { fromNode: over.id, fromSide: over.side, bends: [] },
                )
              : remove(saved, new Set([edge.id])),
          );
        else if (over) {
          const id = newId();
          const added = {
            ...lineBetween(id, [from.id, from.side], [over.id, over.side]),
            ...usualEnds(byId.get(from.id), byId.get(over.id)),
          };
          if (!hasRoomFor(saved, { nodes: [], edges: [added] }))
            return setFull(true);
          commit({ ...saved, edges: [...saved.edges, added] });
          setChosen(new Set([id]));
        } else {
          isMenu = true;
          setMenu({
            at: { x: event.clientX, y: event.clientY },
            spot: { at: loose.to, line: loose },
          });
        }
      },
      onEnd: () => {
        // The line stays in sight while the person says what it leads to.
        if (!isMenu) setLive(still);
      },
    });
  };

  const onPointerDown = (event: PointerEvent) => {
    const { target, button } = event;
    if (isElsewhere(event) || isWriting(target)) return;
    const isHand = isSpace.current || tool === "hand";
    if (button === 1 || (button === 0 && isHand)) {
      focusBoard();
      return pan(event);
    }
    if (button !== 0 || event.ctrlKey) return;
    // The focus goes where it belongs here, and no words are selected.
    event.preventDefault();
    setEditing(undefined);
    const part = partOf(target);
    const id = part?.dataset.part;
    if (isMaking(tool)) {
      focusBoard();
      return lay(event, tool);
    }
    if (tool === "line") {
      focusBoard();
      const node = id && byId.get(id);
      if (!node) return;
      const side = nearestSide(node, pointAt(event));
      return draw(event, { from: { id, side } });
    }
    if (!part || !id) {
      focusBoard();
      return frame(event);
    }
    focusPart(id);
    const { handle, dot, end } = (target as HTMLElement).dataset;
    const edge = edges.find((edge) => edge.id === id);
    if (edge && (end === "from" || end === "to"))
      return draw(event, {
        edge: { id, end },
        from:
          end === "to"
            ? { id: edge.fromNode, side: edge.fromSide }
            : { id: edge.toNode, side: edge.toSide },
      });
    if (edge) {
      const others = [...selected].filter((other) => other !== id);
      if (!event.shiftKey) setChosen(new Set([id]));
      else setChosen(new Set(selected.has(id) ? others : [...selected, id]));
      return;
    }
    if (dot) return draw(event, { from: { id, side: dot as Side } });
    if (handle) return resize(event, id, handle);
    drag(event, id);
  };

  const onDoubleClick = (event: MouseEvent) => {
    if (isElsewhere(event) || isWriting(event.target) || tool !== "select")
      return;
    const id = partOf(event.target)?.dataset.part;
    const end = (event.target as Element).closest<HTMLElement>("[data-at]")
      ?.dataset.at as "from" | "to" | undefined;
    const isName = (event.target as Element).closest("[data-label]") !== null;
    const node = id && byId.get(id);
    // Within a group a card is written as anywhere else on the board.
    if (id && !(node && isGroup(node) && !isName))
      edit(id, end, { x: event.clientX, y: event.clientY });
    else write({ at: pointAt(event) });
  };

  const onContextMenu = (event: MouseEvent) => {
    if (isElsewhere(event) || isWriting(event.target)) return;
    event.preventDefault();
    const id = partOf(event.target)?.dataset.part;
    if (id && !selected.has(id)) setChosen(new Set([id]));
    if (!id) setChosen(NONE);
    setMenu({
      at: { x: event.clientX, y: event.clientY },
      spot: { at: pointAt(event) },
    });
  };

  // --- The keys

  /** Scrolls as little as shows a box whole. */
  const reveal = (box: Box) =>
    setView((view) => {
      if (size.width === 0) return view;
      const by = (start: number, length: number, room: number) =>
        start < 0 ? -start + GRID : Math.min(0, room - start - length - GRID);
      const { scale } = view;
      const left = box.x * scale + view.x;
      const top = box.y * scale + view.y;
      return {
        scale,
        x: view.x + by(left, box.width * scale, size.width),
        y: view.y + by(top, box.height * scale, size.height),
      };
    });

  const nudge = (x: number, y: number) => {
    if (selectedNodes.length === 0)
      return setView((view) => ({
        ...view,
        x: view.x - 3 * x,
        y: view.y - 3 * y,
      }));
    commit(move(saved, withContents(nodes, selected), { x, y }), "nudge");
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { key, code, shiftKey } = event;
    if (isElsewhere(event)) return;
    if (isWriting(event.target)) {
      const isLine = event.target instanceof HTMLTextAreaElement;
      const isDone = key === "Escape" || (key === "Enter" && isLine);
      if (!isDone || isForText.current) return;
      const isPlan = isLine && byId.get(editingId ?? "")?.type === "item";
      if (key === "Enter" && isPlan) return;
      event.preventDefault();
      return stopEditing();
    }
    const isCommand = event.metaKey || event.ctrlKey;
    const step = shiftKey ? 5 * GRID : GRID;
    const [only] = selected.size === 1 ? selected : [];
    const act = (): (() => void) | undefined => {
      if (isCommand)
        switch (key.toLowerCase()) {
          case "a":
            return () => setChosen(new Set(nodes.map(({ id }) => id)));
          case "d":
            return duplicate;
          case "z":
            return () => (shiftKey ? redo : undo)?.();
          case "y":
            return () => redo?.();
          default:
            return undefined;
        }
      if (shiftKey && code === "Digit1") return actions.onShowAll;
      if (shiftKey && code === "Digit2") return actions.onShowSelected;
      if (key === "ContextMenu" || (key === "F10" && shiftKey))
        return () => {
          const at = (event.target as Element).getBoundingClientRect();
          const isBoard = event.target === board.current;
          const corner = isBoard
            ? { x: at.left + at.width / 2, y: at.top + at.height / 2 }
            : { x: at.left + 24, y: at.top + 24 };
          setMenu({ at: corner, spot: {} });
        };
      switch (key) {
        case " ":
          return () => {
            isSpace.current = true;
            setSpaceHeld(true);
          };
        case "Escape":
          if (tool !== "select") return () => choose("select");
          return selected.size > 0
            ? () => {
                setChosen(NONE);
                focusBoard();
              }
            : undefined;
        case "Enter":
          if (isMaking(tool)) return () => make(tool, {});
          return () => only && edit(only);
        case "Delete":
        case "Backspace":
          return removeAll;
        case "ArrowLeft":
          return () => nudge(-step, 0);
        case "ArrowRight":
          return () => nudge(step, 0);
        case "ArrowUp":
          return () => nudge(0, -step);
        case "ArrowDown":
          return () => nudge(0, step);
      }
    };
    const action = act();
    if (!action) return;
    event.preventDefault();
    action();
  };

  /** The keys that work beside the board too, such as after a press in one of its bars. */
  const onToolKey = (event: KeyboardEvent) => {
    const { target, currentTarget, key, shiftKey, altKey, repeat } = event;
    // A menu and a dialog are no part of the board, but tell it of their keys.
    const isHere = currentTarget.contains(target as Node);
    if (!isHere || event.defaultPrevented || altKey || isWriting(target))
      return;
    const letter = letterOf(event);
    const act = (): (() => void) | undefined => {
      if (event.metaKey || event.ctrlKey)
        switch (letter) {
          case "=":
          case "+":
            return () => zoom((scale) => scale * 1.25);
          case "-":
            return () => zoom((scale) => scale / 1.25);
          case "0":
            return () => zoom(() => 1);
          case "'":
            return shiftKey ? undefined : showDots;
          case "g":
            return shiftKey ? undefined : group;
          default:
            return undefined;
        }
      if (shiftKey || repeat) return undefined;
      if (letter === "s") return () => setShapesOpen(true);
      if (letter === "i") return () => setPicking({});
      const next = key === "Escape" ? "select" : toolOfKey(letter);
      return next && next !== tool ? () => choose(next) : undefined;
    };
    const action = act();
    if (!action) return;
    event.preventDefault();
    action();
  };

  useEffect(() => {
    const element = board.current!;
    const listening = new AbortController();
    const { signal } = listening;
    const release = (event?: Event) => {
      if (event instanceof window.KeyboardEvent && event.key !== " ") return;
      isSpace.current = false;
      setSpaceHeld(false);
    };
    const press = ({ key }: { readonly key?: string }) => {
      isTabbing.current = key === "Tab";
      isByKey.current = key !== undefined;
    };
    // Nothing scrolls the board, so it goes along itself when the keys lead the cursor out of sight.
    document.addEventListener(
      "selectionchange",
      () => {
        const cursor = isByKey.current && cursorIn(element);
        if (cursor) setView((view) => keepInSight(view, cursor, element));
      },
      { signal },
    );
    window.addEventListener("keydown", press, { signal, capture: true });
    window.addEventListener("pointerdown", () => press({}), {
      signal,
      capture: true,
    });
    window.addEventListener("keyup", release, { signal });
    window.addEventListener("blur", release, { signal });
    // WebKit tells of a copy and a paste outside a text only when it is told here that somebody listens.
    for (const type of ["beforecopy", "beforecut", "beforepaste"])
      element.addEventListener(
        type,
        (event) => {
          if (!isWriting(event.target!)) event.preventDefault();
        },
        { signal },
      );
    return () => listening.abort();
  }, [setView]);

  // --- The clipboard, and what is dragged here from the contents

  const copy = (event: ClipboardEvent, isCut: boolean) => {
    if (isWriting(event.target) || selectedNodes.length === 0) return;
    event.preventDefault();
    const some = pick(saved, selected);
    const words = some.nodes
      .map((node) =>
        node.type === "text" || node.type === "page"
          ? node.text
          : node.type === "group"
            ? node.label
            : node.type === "shape"
              ? [node.name, ...node.fields, ...node.methods].join("\n")
              : itemOf(node)?.title,
      )
      .filter(Boolean)
      .join("\n\n");
    rememberCopied({ words: words || "Card", some });
    event.clipboardData.setData("text/plain", words || "Card");
    if (isCut) removeAll();
  };
  const paste = (event: ClipboardEvent) => {
    if (isWriting(event.target)) return;
    event.preventDefault();
    const words = event.clipboardData
      .getData("text/plain")
      .replace(/\r\n?/g, "\n");
    const copied = lastCopied();
    if (words === copied?.words) {
      const box = boundsOf(copied.some.nodes)!;
      const { x, y } = openSpot(nodes, box, seen);
      const by = { x: x - box.x, y: y - box.y };
      // Cards of another place would show items that are not here.
      const some = {
        ...copied.some,
        nodes: copied.some.nodes.filter(
          (node) => node.type !== "item" || itemOf(node),
        ),
      };
      const left = new Set(some.nodes.map(({ id }) => id));
      const edges = some.edges.filter(
        ({ fromNode, toNode }) => left.has(fromNode) && left.has(toNode),
      );
      return grow(copyOf({ ...some, edges }, by, newId), (canvas) => canvas);
    }
    // The core takes no sign that nobody sees, but a line's end and a tab.
    const text = words.replace(/[^\P{Cc}\n\t]/gu, "");
    if (!text.trim()) return;
    if (isDiagram(text) || isSequence(text))
      try {
        return describe(text);
      } catch (error) {
        // What cannot be read as a diagram is a text as any other.
        if (!(error instanceof DiagramError)) throw error;
      }
    if (text.length > 10_000) return setFull(true);
    put({ type: "text", text }, {});
  };
  const isItem = (event: DragEvent) =>
    event.dataTransfer.types.includes(itemDragType);
  const onDrop = (event: DragEvent) => {
    if (!isItem(event)) return;
    event.preventDefault();
    const itemId = event.dataTransfer.getData(itemDragType);
    if (items.some(({ id }) => id === itemId))
      put({ type: "item", itemId }, { at: pointAt(event) });
  };

  /** Takes what is typed in a card, and makes the card as high as its text. */
  const type = (id: string, text: string, part: ShapePart = "name") => {
    const edge = edges.find((edge) => edge.id === id);
    if (edge) {
      const label = editingEnd ? (`${editingEnd}Label` as const) : "label";
      return commit(changeEdge(saved, id, { [label]: text }), id);
    }
    const element = board.current!.querySelector<HTMLElement>(
      `[data-part="${id}"]`,
    )!;
    const needed = Math.ceil(element.offsetHeight / GRID) * GRID;
    commit(
      change(saved, id, (node) => {
        if (node.type === "group") return { ...node, label: text };
        if (node.type === "shape") return grown(written(node, part, text));
        if (node.type !== "text" && node.type !== "page") return node;
        const isHigher = element.offsetHeight > node.height;
        const height = isHigher ? Math.min(20_000, needed) : node.height;
        return { ...node, text, height };
      }),
      id,
    );
  };

  const { line } = live;
  const start = line && byId.get(line.from.id);
  const over = line?.over && byId.get(line.over.id);
  const looseEdge = edges.find(({ id }) => id === line?.edge?.id);
  const isStill = live === still;
  const bounds = boundsOf(
    selectedNodes.length > 0
      ? selectedNodes
      : edges
          .filter(({ id }) => selected.has(id))
          .map((edge) => ({
            ...middleOfLine({
              edge,
              shift: shifts.get(edge.id),
              from: byId.get(edge.fromNode)!,
              to: byId.get(edge.toNode)!,
            }),
            width: 0,
            height: 0,
          })),
  );
  // Dots that are too near to each other to tell apart are drawn farther away.
  const spacing =
    GRID *
    view.scale *
    2 ** Math.max(0, Math.ceil(Math.log2(0.6 / view.scale)));

  const tip = isStill && !menu ? tipOf(tool) : undefined;

  return (
    <div className={styles.around} onKeyDown={onToolKey}>
      <div
        ref={board}
        role="group"
        aria-label="Board"
        tabIndex={0}
        data-panning={live.isPanning}
        data-tool={isSpaceHeld ? "hand" : isMaking(tool) ? "make" : tool}
        className={styles.board}
        style={{
          backgroundImage: canvas.background === "plain" ? "none" : undefined,
          backgroundSize: `${spacing}px ${spacing}px`,
          backgroundPosition: `${view.x - spacing / 2}px ${view.y - spacing / 2}px`,
        }}
        onPointerDown={onPointerDown}
        // The focus and the selection of words were seen to when the pointer was pressed.
        onMouseDown={(event) => {
          if (!isElsewhere(event) && !isWriting(event.target))
            event.preventDefault();
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        onKeyDownCapture={({ target, nativeEvent }) => {
          // An open menu of the text takes the key first, and so does an input method.
          isForText.current =
            nativeEvent.isComposing ||
            (target as Element).hasAttribute("aria-activedescendant");
        }}
        onKeyDown={onKeyDown}
        onFocus={({ target }) => {
          // By Tab. The pointer has chosen already, and a menu that closes gives the focus back.
          const id = target.dataset.part;
          if (!id || selected.has(id) || !isTabbing.current) return;
          setChosen(new Set([id]));
          const node = byId.get(id);
          if (node) reveal(node);
        }}
        onCopy={(event) => copy(event, false)}
        onCut={(event) => copy(event, true)}
        onPaste={paste}
        onDragOver={(event) => {
          if (!isItem(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={onDrop}
      >
        <div
          className={styles.world}
          style={
            {
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
              "--scale": view.scale,
            } as React.CSSProperties
          }
        >
          <svg className={styles.lines} width="1" height="1">
            {edges.map(
              (edge) =>
                edge !== looseEdge && (
                  <Line
                    key={edge.id}
                    edge={edge}
                    from={byId.get(edge.fromNode)!}
                    to={byId.get(edge.toNode)!}
                    shift={shifts.get(edge.id)}
                    name={`Line from ${nameOf(byId.get(edge.fromNode)!, itemOf(byId.get(edge.fromNode)))} to ${nameOf(byId.get(edge.toNode)!, itemOf(byId.get(edge.toNode)))}${edge.label && `: ${edge.label}`}`}
                    isSelected={selected.has(edge.id)}
                  />
                ),
            )}
            {line && start && (
              <g
                data-colour={looseEdge?.colour ?? undefined}
                className={styles.line}
              >
                <Curve
                  from={{
                    point: pointOn(start, line.from.side),
                    side: line.from.side,
                    end: looseEdge
                      ? looseEdge[line.edge?.end === "to" ? "fromEnd" : "toEnd"]
                      : usualEnds(start, over).fromEnd,
                  }}
                  to={{
                    point:
                      over && line.over
                        ? pointOn(over, line.over.side)
                        : line.to,
                    side: line.over?.side ?? opposite(line.from.side),
                    end: looseEdge
                      ? looseEdge[line.edge?.end === "to" ? "toEnd" : "fromEnd"]
                      : usualEnds(start, over).toEnd,
                  }}
                  style={looseEdge?.style}
                />
              </g>
            )}
          </svg>
          {edges.map((edge) => (
            <LineLabel
              key={edge.id}
              edge={edge}
              at={middleOfLine({
                edge,
                shift: shifts.get(edge.id),
                from: byId.get(edge.fromNode)!,
                to: byId.get(edge.toNode)!,
              })}
              isEditing={edge.id === editingId && !editingEnd}
              onChange={(label) => type(edge.id, label)}
            />
          ))}
          {edges.map((edge) => (
            <EndLabels
              key={edge.id}
              edge={edge}
              from={byId.get(edge.fromNode)!}
              to={byId.get(edge.toNode)!}
              shift={shifts.get(edge.id)}
              editing={edge.id === editingId ? editingEnd : undefined}
              onChange={(label) => type(edge.id, label)}
            />
          ))}
          {
            // In the order of their ids, which stays when one comes to the front: only its level changes.
            nodes
              .map((node, level) => ({ node, level }))
              .toSorted((a, b) => (a.node.id < b.node.id ? -1 : 1))
              .map(({ node, level }) => (
                <Card
                  key={node.id}
                  node={node}
                  level={level}
                  item={itemOf(node)}
                  place={place}
                  writings={writings}
                  isFresh={fresh.has(node.id)}
                  isSelected={selected.has(node.id)}
                  isAlone={selected.size === 1 && selected.has(node.id)}
                  isDrawn={isReadable && isSeen(node)}
                  target={
                    line?.over?.id === node.id ? line.over.side : undefined
                  }
                  editing={
                    node.id === editingId
                      ? {
                          onText: (text, part) => type(node.id, text, part),
                          most: MOST_TEXT - textLength(saved) + lengthOf(node),
                          at: editingAt,
                        }
                      : undefined
                  }
                />
              ))
          }
          {live.frame && (
            <div
              className={styles.frame}
              style={{
                left: live.frame.x,
                top: live.frame.y,
                width: live.frame.width,
                height: live.frame.height,
              }}
            />
          )}
          {live.guides?.map(({ axis, at, from, to }) => (
            <div
              key={axis}
              className={styles.guide}
              data-axis={axis}
              style={
                axis === "x"
                  ? { left: at, top: from, height: to - from }
                  : { top: at, left: from, width: to - from }
              }
            />
          ))}
        </div>
      </div>
      {nodes.length === 0 && !live.frame && (
        <p className={styles.hint}>
          Double-click anywhere to write a card, or choose a tool below.
        </p>
      )}
      <p role="status" className={styles.tip}>
        {tip}
      </p>
      {isFull && (
        <p role="status" className={styles.full}>
          There is no more room on this canvas. It holds 500 cards, 1,000 lines
          and 200,000 characters.
        </p>
      )}
      {isStill && !menu && editingId === undefined && bounds && (
        <SelectionBar
          left={(bounds.x + bounds.width / 2) * view.scale + view.x}
          top={
            // Above the name of an item or a group, which stands over it.
            (bounds.y -
              (selectedNodes.some(
                ({ type }) => type === "item" || type === "group",
              )
                ? 26
                : 0)) *
              view.scale +
            view.y
          }
          width={size.width}
          on={actions}
        />
      )}
      <Tools
        tool={tool}
        onTool={choose}
        onPick={() => setPicking({})}
        onDescribe={actions.onDescribe}
        isShapesOpen={isShapesOpen}
        onShapesOpen={setShapesOpen}
      />
      {isDescribing && (
        <DiagramDialog onRead={describe} onClose={() => setDescribing(false)} />
      )}
      <ViewControls
        scale={view.scale}
        onZoom={zoom}
        onPointed={focusBoard}
        onShowAll={actions.onShowAll}
        hasDots={canvas.background === "dots"}
        onDots={showDots}
        onUndo={undo}
        onRedo={redo}
      />
      {menu && (
        <BoardMenu
          at={menu.at}
          spot={menu.spot}
          on={actions}
          onClose={() => {
            setMenu(undefined);
            setLive(still);
          }}
        />
      )}
      {picking && (
        <PickDialog
          title="Add an item"
          find="Find by name"
          rows={items.map(({ id, kind, title }) => ({
            id,
            name: title,
            icon: <KindIcon kind={kind} />,
          }))}
          noMatch={
            items.length === 0
              ? "There is nothing else here to add yet."
              : "Nothing has that name."
          }
          onPick={(itemId) => {
            put({ type: "item", itemId }, picking);
            setPicking(undefined);
          }}
          onClose={() => setPicking(undefined)}
        />
      )}
    </div>
  );
}
