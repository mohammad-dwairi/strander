import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "./Icon";
import { actionIn } from "./keymap/keymap";
import { ContextMenu, MenuItem, MenuLine } from "./Menu";
import styles from "./TabOrder.module.css";

export interface TabInOrder {
  readonly id: string;
  readonly name: string;
}

export interface TabOrderProps {
  /** The tabs of the row that can change places, in their order. */
  readonly tabs: readonly TabInOrder[];
  /** Puts a tab before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void;
  /** What else the menu of a tab has: what stands before the moves, and what stands after them. */
  readonly menuStart?: (id: string) => ReactNode;
  readonly menuEnd: (id: string) => ReactNode;
  /** Is told before the menu opens, which takes the focus. */
  readonly onMenu?: () => void;
  /** Where a tab goes that is dropped outside of its row, before what the row says of that point. */
  readonly dropAt?: (
    id: string,
    at: { readonly x: number; readonly y: number },
    row: Element,
  ) => TabDrop | undefined;
  /** Another key on a tab. Says whether it did something. */
  readonly onKey?: (event: KeyboardEvent, id: string) => boolean;
}

/** A tab under the pointer. */
interface Drag {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly drop?: TabDrop;
}

interface Line {
  readonly left: number;
  readonly top: number;
  readonly height: number;
}

/** What a drop does at a point, and what shows it: a line between two tabs, or the area that the tab gets. */
export interface TabDrop {
  readonly line?: Line;
  readonly area?: Line & { readonly width: number };
  readonly onDrop: () => void;
}

/** Where a drop goes to, and the line that shows it. */
interface Spot {
  readonly beforeId: string | null;
  readonly line: Line;
}

interface OpenMenu {
  readonly id: string;
  readonly at: { readonly x: number; readonly y: number };
}

/** How far the pointer goes before a press is a drag, in pixels. */
const SLACK = 5;
/** How near to the row a drop has to be, over and under it. */
export const NEAR = 40;
/** How near to an end of the row the pointer scrolls it, and how far at each frame. */
const EDGE = 24;
const SCROLL = 8;

const tabsIn = (row: Element) => [
  ...row.querySelectorAll<HTMLElement>("[data-tab]"),
];

/**
 * The order of a row of tabs, which is the person's own: they drag a tab with the pointer, move it with the keys, or
 * with its menu, which the right button and ⇧F10 open. Each tab is one element that takes the props of `tab`, and its
 * first button goes to it. `over` is drawn beside the tabs.
 *
 * It listens to the pointer and not to the browser's own drag, which never starts on a button of React Aria.
 */
export function useTabOrder({
  tabs,
  onMove,
  menuStart,
  menuEnd,
  onMenu,
  dropAt,
  onKey,
}: TabOrderProps) {
  const [drag, setDrag] = useState<Drag>();
  const [menu, setMenu] = useState<OpenMenu>();
  // A tab can come or go while another is dragged.
  const latest = useRef({ tabs, onMove, dropAt });
  const dragging = useRef<AbortController>(undefined);
  /** The button of a tab that was moved with the keys. The browser takes the focus from what it puts elsewhere. */
  const focused = useRef<HTMLElement>(undefined);
  useLayoutEffect(() => {
    latest.current = { tabs, onMove, dropAt };
    focused.current?.focus();
    focused.current = undefined;
  }, [tabs, onMove, dropAt]);
  useEffect(() => () => dragging.current?.abort(), []);

  const openMenu = (menu: OpenMenu) => {
    onMenu?.();
    setMenu(menu);
  };
  const step = (id: string, by: 1 | -1) => {
    const at = tabs.findIndex((tab) => tab.id === id);
    const to = at + by;
    if (at < 0 || to < 0 || to >= tabs.length) return false;
    onMove(id, tabs[by < 0 ? to : to + 1]?.id ?? null);
    return true;
  };

  const startDrag = (id: string, down: PointerEvent<HTMLElement>) => {
    const tab = down.currentTarget;
    const row = tab.parentElement!;
    const { pointerId } = down;
    const hadFocus = document.activeElement;
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    let at = { x: down.clientX, y: down.clientY };
    const from = at;
    let isDragged = false;
    let isEndingPress = false;
    dragging.current?.abort();
    dragging.current = listening;

    const dropNow = (): TabDrop | undefined => {
      const { tabs, onMove, dropAt } = latest.current;
      const across = dropAt?.(id, at, row);
      if (across) return across;
      const ids = tabs.map((tab) => tab.id);
      const spot = spotAt(row, ids, id, at);
      return (
        spot && { line: spot.line, onDrop: () => onMove(id, spot.beforeId) }
      );
    };
    const show = () => setDrag({ id, ...at, drop: dropNow() });
    const scroll = () => {
      if (listening.signal.aborted) return;
      const { left, right } = row.getBoundingClientRect();
      const by =
        at.x < left + EDGE ? -SCROLL : at.x > right - EDGE ? SCROLL : 0;
      const before = row.scrollLeft;
      if (by) row.scrollLeft += by;
      if (row.scrollLeft !== before) show();
      requestAnimationFrame(scroll);
    };
    const begin = () => {
      isDragged = true;
      // The press ends here, so that letting go does not open the tab.
      isEndingPress = true;
      tab.dispatchEvent(
        new window.PointerEvent("pointercancel", { bubbles: true, pointerId }),
      );
      isEndingPress = false;
      // The pointer is heard outside the window too.
      tab.setPointerCapture?.(pointerId);
      requestAnimationFrame(scroll);
    };
    const end = () => {
      listening.abort();
      setDrag(undefined);
      // It stays where the person was, such as in a terminal.
      if (isDragged && hadFocus instanceof HTMLElement && hadFocus.isConnected)
        hadFocus.focus();
    };

    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId !== pointerId) return;
        at = { x: event.clientX, y: event.clientY };
        const isFar = Math.hypot(at.x - from.x, at.y - from.y) >= SLACK;
        if (!isDragged && isFar) begin();
        if (isDragged) show();
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (event) => {
        if (event.pointerId !== pointerId) return;
        const drop = isDragged ? dropNow() : undefined;
        end();
        drop?.onDrop();
      },
      options,
    );
    window.addEventListener(
      "pointercancel",
      () => {
        if (!isEndingPress) end();
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => {
        if (!isDragged || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        end();
      },
      options,
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: string) => {
    const { key, shiftKey } = event;
    const action = actionIn("tabs", event);
    if (key === "ContextMenu" || (key === "F10" && shiftKey)) {
      const { left, bottom } = event.currentTarget.getBoundingClientRect();
      openMenu({ id, at: { x: left, y: bottom } });
    } else if (action === "moveLeft" || action === "moveRight") {
      if (step(id, action === "moveLeft" ? -1 : 1))
        focused.current = event.target as HTMLElement;
    } else if (!onKey?.(event, id)) return;
    event.preventDefault();
  };

  const ofMenu = tabs.findIndex(({ id }) => id === menu?.id);
  const dragged = tabs.find(({ id }) => id === drag?.id);
  const move = (by: 1 | -1) => (
    <MenuItem
      icon={<Icon name={by < 0 ? "left" : "right"} />}
      name={by < 0 ? "Move left" : "Move right"}
      keysOf={by < 0 ? "moveLeft" : "moveRight"}
      isDisabled={by < 0 ? ofMenu === 0 : ofMenu === tabs.length - 1}
      onAction={() => step(tabs[ofMenu].id, by)}
    />
  );

  return {
    isMenuOpen: ofMenu >= 0,

    /** What makes an element the tab of an id. */
    tab: (id: string, className: string) => ({
      className:
        id === dragged?.id ? `${className} ${styles.dragged}` : className,
      "data-tab": id,
      "data-keys": "tabs",
      "data-menu": id === tabs[ofMenu]?.id || undefined,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, id),
      onContextMenu: (event: MouseEvent) => {
        event.preventDefault();
        openMenu({ id, at: { x: event.clientX, y: event.clientY } });
      },
      // The focus stays where it was, such as in a terminal, when the right button is pressed.
      onMouseDown: (event: MouseEvent) => {
        if (event.button === 2) event.preventDefault();
      },
      onPointerDownCapture: (event: PointerEvent<HTMLElement>) => {
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        if (event.ctrlKey) return event.stopPropagation();
        const name = event.currentTarget.querySelector("button");
        if (event.button === 0 && name?.contains(event.target as Node))
          startDrag(id, event);
      },
    }),

    over: (
      <>
        {drag?.drop?.line && (
          <span aria-hidden className={styles.line} style={drag.drop.line} />
        )}
        {drag?.drop?.area && (
          <span aria-hidden className={styles.area} style={drag.drop.area} />
        )}
        {drag && dragged && (
          <span
            aria-hidden
            className={styles.preview}
            // At the left of the pointer when the window ends at its right.
            data-left={drag.x > window.innerWidth - 260 || undefined}
            style={{ left: drag.x, top: drag.y }}
          >
            {dragged.name}
          </span>
        )}
        {menu && ofMenu >= 0 && (
          <ContextMenu
            label={`Actions for ${tabs[ofMenu].name}`}
            at={menu.at}
            onClose={() => setMenu(undefined)}
          >
            {menuStart?.(menu.id)}
            {move(-1)}
            {move(1)}
            <MenuLine />
            {menuEnd(menu.id)}
          </ContextMenu>
        )}
      </>
    ),
  };
}

/** Where a drop at a point goes to, or nothing when it is far from the row or would change nothing. */
export function spotAt(
  row: Element,
  tabs: readonly string[],
  id: string,
  { x, y }: { readonly x: number; readonly y: number },
): Spot | undefined {
  const { top, bottom } = row.getBoundingClientRect();
  if (y < top - NEAR || y > bottom + NEAR) return;
  const found = tabsIn(row).map((tab) => {
    const box = tab.getBoundingClientRect();
    const isOpen = tab.dataset.open !== undefined;
    const distance = Math.max(box.left - x, x - box.right, 0);
    // The open one can lie over others, at an end of the row.
    return {
      id: tab.dataset.tab!,
      box,
      distance: isOpen ? distance - 1 : distance,
    };
  });
  if (found.length === 0) return;
  const { id: besideId, box } = found.reduce((nearest, tab) =>
    tab.distance < nearest.distance ? tab : nearest,
  );
  const isBefore = x < box.left + box.width / 2;
  const at = tabs.indexOf(besideId);
  const from = tabs.indexOf(id);
  const to = isBefore ? at : at + 1;
  // One that comes from another row is between any two.
  const isThere = from >= 0 && (to === from || to === from + 1);
  if (at < 0 || isThere) return;
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  return {
    beforeId: tabs[to] ?? null,
    line: {
      left: isBefore ? box.left - gap / 2 : box.right + gap / 2,
      top: box.top,
      height: box.height,
    },
  };
}
