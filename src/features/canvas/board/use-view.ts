import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type Box, middleOf, type Point } from "../../../records/canvas";

/** Which part of the board is on screen: a point of the board is drawn at its place times `scale`, plus `x` and `y`. */
export interface View extends Point {
  readonly scale: number;
}

const SMALLEST = 0.1;

const LARGEST = 2;

/** The room that is left around what is shown whole, in pixels of the screen. */
const MARGIN = 64;

/** Where each canvas was left, for as long as the window is open. */
const left = new Map<string, View>();

/** A pinch on a trackpad, which WebKit on the Mac tells in events of its own. */
interface GestureEvent extends UIEvent {
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
}

const limited = (scale: number) => Math.min(LARGEST, Math.max(SMALLEST, scale));

/** The same view at another zoom, where the point `at` of the screen stays. */
function zoomed(view: View, scale: number, at: Point): View {
  const to = limited(scale);
  const by = to / view.scale;
  return {
    scale: to,
    x: at.x - (at.x - view.x) * by,
    y: at.y - (at.y - view.y) * by,
  };
}

/** A box in the middle of the screen, whole, and never larger than it is. */
function viewOf(box: Box, width: number, height: number): View {
  const scale = limited(
    Math.min(
      1,
      (width - 2 * MARGIN) / Math.max(1, box.width),
      (height - 2 * MARGIN) / Math.max(1, box.height),
    ),
  );
  const { x, y } = middleOf(box);
  return { scale, x: width / 2 - x * scale, y: height / 2 - y * scale };
}

/**
 * The view of a board in `boardRef`, which two fingers or the wheel move, and a pinch, or the wheel with ⌘, ⌃ or the
 * space bar, zooms. A canvas that was open before is where it was left, and any other one is shown whole.
 */
export function useView(
  id: string,
  boardRef: RefObject<HTMLElement | null>,
  all: Box | undefined,
  /** Whether the space bar is held. */
  isSpace: RefObject<boolean>,
) {
  const [view, setView] = useState<View>(
    () => left.get(id) ?? { x: 0, y: 0, scale: 1 },
  );
  const [size, setSize] = useState({ width: 0, height: 0 });
  const wasLeft = useRef(left.has(id));
  const first = useRef(all);

  useLayoutEffect(() => {
    const board = boardRef.current!;
    const measure = () => {
      const { width, height } = board.getBoundingClientRect();
      setSize({ width, height });
      if (wasLeft.current || width === 0) return;
      wasLeft.current = true;
      setView(
        viewOf(
          first.current ?? { x: 0, y: 0, width: 0, height: 0 },
          width,
          height,
        ),
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, [boardRef]);

  useEffect(() => {
    if (wasLeft.current) left.set(id, view);
  }, [id, view]);

  useEffect(() => {
    const board = boardRef.current!;
    const listening = new AbortController();
    // Not passive: the window would zoom or go back a page otherwise.
    const options = { passive: false, signal: listening.signal };
    const pointOf = (event: { clientX: number; clientY: number }) => {
      const { left, top } = board.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const onWheel = (event: WheelEvent) => {
      const isZoom = event.metaKey || event.ctrlKey || isSpace.current;
      if (!isZoom && canScroll(event)) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      const x = event.deltaX * unit;
      const y = event.deltaY * unit;
      if (isZoom) {
        const by = Math.exp(-Math.min(50, Math.max(-50, y)) / 100);
        const at = pointOf(event);
        setView((view) => zoomed(view, view.scale * by, at));
      } else {
        // The Mac turns the wheel sideways itself while ⇧ is held.
        const isTurned = event.shiftKey && x === 0;
        setView((view) => ({
          ...view,
          x: view.x - (isTurned ? y : x),
          y: view.y - (isTurned ? 0 : y),
        }));
      }
    };
    /** The scale of the pinch at its last event: each tells it from the start of the pinch on. */
    let before = 1;
    const onPinch = (event: Event) => {
      event.preventDefault();
      const { scale, clientX, clientY } = event as GestureEvent;
      const by = event.type === "gesturestart" ? 1 : scale / before;
      before = scale;
      const at = pointOf({ clientX, clientY });
      setView((view) => zoomed(view, view.scale * by, at));
    };
    board.addEventListener("wheel", onWheel, options);
    for (const type of ["gesturestart", "gesturechange", "gestureend"])
      board.addEventListener(type, onPinch, options);
    return () => listening.abort();
  }, [boardRef, isSpace]);

  /** Shows a box whole, in the middle. */
  const show = useCallback(
    (box?: Box) =>
      setView((view) => {
        const { width, height } = boardRef.current!.getBoundingClientRect();
        return box && width > 0 ? viewOf(box, width, height) : view;
      }),
    [boardRef],
  );
  /** Zooms around the middle of the screen. */
  const zoom = useCallback(
    (to: (scale: number) => number) =>
      setView((view) => {
        const { width, height } = boardRef.current!.getBoundingClientRect();
        const middle = { x: width / 2, y: height / 2 };
        return zoomed(view, to(view.scale), middle);
      }),
    [boardRef],
  );
  return { view, setView, size, show, zoom };
}

/** Whether the wheel is for the text of a chosen card, which has more of it than fits. */
function canScroll({ target, deltaX, deltaY }: WheelEvent) {
  const content = (target as Element).closest("[data-scrolls]");
  return (
    content !== null &&
    content.scrollHeight > content.clientHeight &&
    Math.abs(deltaY) >= Math.abs(deltaX)
  );
}

/** The part of the board that is on screen. */
export const inSight = (
  { x, y, scale }: View,
  { width, height }: { readonly width: number; readonly height: number },
): Box => ({
  x: -x / scale,
  y: -y / scale,
  width: width / scale,
  height: height / scale,
});
