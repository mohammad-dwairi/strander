import {
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import type { Screens } from "../../ipc/types/Screens";
import { IconButton } from "../Button";
import { MarkdownTree, Source } from "../markdown/Markdown";
import { screensOf } from "../markdown/screens";
import { useTree } from "../markdown/useTree";
import { Ink, type Stroke } from "./Ink";
import styles from "./Presentation.module.css";

export interface PresentationProps {
  readonly title: string;
  /** Markdown that a person or an AI session wrote. */
  readonly text: string;
  readonly screens: Screens;
  /** Whether it is on smooth paper. */
  readonly hasTexture?: boolean;
  readonly onEnd: () => void;
}

/** How long the controls stay once the pointer rests, in milliseconds. */
const REST = 2500;
/** How near the lower edge the pointer brings the controls while it points or draws, in pixels. */
const NEAR = 110;
/** How much of its height a screen scrolls at once, so that the last lines are still there. */
const PAGE = 0.85;
const LINE = 0.15;

const nothingDrawn: readonly Stroke[] = [];

/**
 * A text over the whole window, one part of it at a time, to show to others. A part that is higher than the window
 * scrolls, and no letter gets smaller for it. What is drawn over it goes with the part.
 */
export function Presentation({
  title,
  text,
  screens,
  hasTexture = false,
  onEnd,
}: PresentationProps) {
  const tree = useTree(text);
  const all = useMemo(
    () =>
      typeof tree === "string" ? undefined : screensOf(tree, title, screens),
    [tree, title, screens],
  );
  const [{ at, isFromAfter }, setPlace] = useState({
    at: 0,
    isFromAfter: false,
  });
  const [tool, setTool] = useState<"point" | "draw">();
  const [strokes, setStrokes] = useState(nothingDrawn);
  const [isAwake, setAwake] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: -100, y: -100 });
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const count = all?.length ?? 1;
  const hasDrawn = strokes.length > 0;

  const goTo = useCallback(
    (to: number, isFromAfter = false) => {
      if (to < 0 || to >= count || to === at) return;
      setPlace({ at: to, isFromAfter });
      setStrokes(nothingDrawn);
    },
    [at, count],
  );
  const toggle = (other: "point" | "draw") =>
    setTool((tool) => (tool === other ? undefined : other));
  const clear = () => setStrokes(nothingDrawn);

  // Back into a long one leads to its end, where the person came from.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && isFromAfter) element.scrollTop = element.scrollHeight;
  }, [at, isFromAfter]);

  const placeDot = () => {
    const { x, y } = pointer.current;
    if (dot.current) dot.current.style.transform = `translate(${x}px, ${y}px)`;
  };
  useLayoutEffect(placeDot, [tool]);

  useEffect(() => () => clearTimeout(rest.current), []);

  useEffect(() => {
    // The lines would lie beside the words that they were drawn on.
    const onResize = () => setStrokes(nothingDrawn);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    /** Scrolls while there is more of this screen, and goes on to the next one after that. */
    function move(by: number, isHeld: boolean) {
      const element = scroller.current;
      if (!element) return;
      const { scrollTop, scrollHeight, clientHeight } = element;
      const left = by > 0 ? scrollHeight - clientHeight - scrollTop : scrollTop;
      if (left > 2) {
        const isCalm = matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const behavior = isCalm || isHeld ? "instant" : "smooth";
        element.scrollBy({ top: by * clientHeight, behavior });
      } else if (!isHeld) goTo(at + Math.sign(by), by < 0);
    }
    function onKey(event: KeyboardEvent) {
      const { key, code, shiftKey, repeat, target } = event;
      if (event.altKey) return;
      if (event.metaKey || event.ctrlKey) {
        if (key.toLowerCase() !== "z" || shiftKey) return;
        event.preventDefault();
        setStrokes((strokes) => strokes.slice(0, -1));
        return;
      }
      const isOnButton = target instanceof Element && target.closest("button");
      if (isOnButton && (key === " " || key === "Enter")) return;
      switch (key) {
        case "ArrowRight":
          goTo(at + 1);
          break;
        case "ArrowLeft":
          goTo(at - 1);
          break;
        case " ":
          move(shiftKey ? -PAGE : PAGE, repeat);
          break;
        // What a remote control for presentations sends.
        case "PageDown":
          move(PAGE, repeat);
          break;
        case "PageUp":
          move(-PAGE, repeat);
          break;
        case "ArrowDown":
          move(LINE, repeat);
          break;
        case "ArrowUp":
          move(-LINE, repeat);
          break;
        case "Home":
          goTo(0);
          break;
        case "End":
          goTo(count - 1);
          break;
        default: {
          // The place of the key, for a keyboard that types other letters.
          const letter = /^[a-z]$/i.test(key) ? key.toLowerCase() : code;
          if (repeat) return;
          if (letter === "p" || letter === "KeyP") toggle("point");
          else if (letter === "d" || letter === "KeyD") toggle("draw");
          else if (letter === "c" || letter === "KeyC") clear();
          else return;
        }
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, count, goTo]);

  function onPointerMove(event: PointerEvent) {
    const { clientX: x, clientY: y, buttons, target } = event;
    const { current: before } = pointer;
    // The browser also tells of a pointer that stands still while what is under it changes.
    if (x === before.x && y === before.y) return;
    pointer.current = { x, y };
    placeDot();
    if (buttons > 0) return;
    clearTimeout(rest.current);
    const isWanted = !tool || y > window.innerHeight - NEAR;
    setAwake(isWanted);
    const isOnControls = (target as Element).closest("[role=toolbar]");
    if (isWanted && !isOnControls)
      rest.current = setTimeout(() => setAwake(false), REST);
  }

  const screen = all?.[at];
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onEnd();
      }}
      data-texture={hasTexture || undefined}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog aria-label={`Presenting ${title}`} className={styles.dialog}>
          <div
            className={styles.stage}
            data-tool={tool}
            data-awake={isAwake || undefined}
            onPointerMove={onPointerMove}
          >
            <div key={at} ref={scroller} className={styles.scroller}>
              <div className={styles.paper}>
                <div
                  className={styles.content}
                  data-opening={
                    (screen?.title && screen.tree.children.length === 0) ||
                    undefined
                  }
                >
                  {screen?.title && (
                    <h1 className={`selectable ${styles.title}`}>
                      {screen.title}
                    </h1>
                  )}
                  {screen && screen.tree.children.length > 0 && (
                    <MarkdownTree tree={screen.tree} level={2} isLarge />
                  )}
                  {tree === "refused" && <Source text={text} />}
                </div>
                <Ink
                  strokes={strokes}
                  onChange={setStrokes}
                  isDrawing={tool === "draw"}
                />
              </div>
            </div>
            {tool === "point" && (
              <div ref={dot} aria-hidden className={styles.dot} />
            )}
            <div
              role="toolbar"
              aria-label="Presentation"
              className={styles.controls}
            >
              <IconButton
                icon="chevron-left"
                label="Previous"
                fixedKeys="←"
                preventFocusOnPress
                isDisabled={at === 0}
                onPress={() => goTo(at - 1)}
              />
              <span
                role="status"
                aria-label={`Screen ${at + 1} of ${count}`}
                className={styles.count}
              >
                {at + 1} / {count}
              </span>
              <IconButton
                icon="chevron-right"
                label="Next"
                fixedKeys="→"
                preventFocusOnPress
                isDisabled={at === count - 1}
                onPress={() => goTo(at + 1)}
              />
              <span className={styles.gap} />
              <IconButton
                icon="pointer"
                label="Pointer"
                fixedKeys="P"
                preventFocusOnPress
                aria-pressed={tool === "point"}
                onPress={() => toggle("point")}
              />
              <IconButton
                icon="pen"
                label="Draw"
                fixedKeys="D"
                preventFocusOnPress
                aria-pressed={tool === "draw"}
                onPress={() => toggle("draw")}
              />
              {hasDrawn && (
                <IconButton
                  icon="eraser"
                  label="Clear drawing"
                  fixedKeys="C"
                  preventFocusOnPress
                  onPress={clear}
                />
              )}
              <span className={styles.gap} />
              <IconButton
                icon="close"
                label="End presentation"
                fixedKeys="Esc"
                preventFocusOnPress
                onPress={onEnd}
              />
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
