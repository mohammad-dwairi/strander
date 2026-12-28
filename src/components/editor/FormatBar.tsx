import type { Command, EditorState } from "prosemirror-state";
import { TextSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import {
  type FormEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Input, TextField, ToggleButton, Toolbar } from "react-aria-components";
import { Icon, type IconName } from "../Icon";
import { Button } from "../Button";
import { isOwn } from "../markdown/live";
import { typedAddress } from "../markdown/webAddress";
import { linkAt, setLink, showAsCard, toggle } from "./commands";
import styles from "./Editor.module.css";
import { chooseLink, liveIn } from "./links";
import { hasFocus } from "./plugins";
import { scaleOf } from "./scaleOf";
import { marks } from "./schema";

const formats = [
  { mark: "strong", name: "Bold", icon: "bold", keys: "⌘B" },
  { mark: "emphasis", name: "Italic", icon: "italic", keys: "⌘I" },
  { mark: "strike", name: "Strikethrough", icon: "strike", keys: "⇧⌘X" },
  { mark: "code", name: "Code", icon: "code", keys: "⌘E" },
] as const satisfies readonly {
  mark: keyof typeof marks;
  name: string;
  icon: IconName;
  keys: string;
}[];

export interface FormatBarProps {
  readonly view: EditorView;
  readonly state: EditorState;
}

/** What can be done with the words that are selected, above them. ⌘K opens the address of a link at once. */
export function FormatBar({ view, state }: FormatBarProps) {
  const [isLinking, setLinking] = useState(false);
  const [isPressed, setPressed] = useState(false);
  const { selection } = state;
  const isText =
    selection instanceof TextSelection &&
    !selection.$from.parent.type.spec.code;
  const link = isText ? linkAt(state) : undefined;
  const hasWords = isText && !selection.empty;

  useEffect(() => {
    const down = (event: globalThis.MouseEvent) =>
      setPressed(view.dom.contains(event.target as Node));
    const up = () => setPressed(false);
    const onKey = (event: KeyboardEvent) => {
      const isMod = event.metaKey || event.ctrlKey;
      if (!isMod || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (liveIn(view.state)) void chooseLink(view);
      else setLinking(true);
    };
    window.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    view.dom.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", down);
      window.removeEventListener("mouseup", up);
      view.dom.removeEventListener("keydown", onKey);
    };
  }, [view]);

  const run = (command: Command) => {
    command(view.state, view.dispatch);
    view.focus();
  };
  const from = link && selection.empty ? link.from : selection.from;
  const canLink = hasWords || link !== undefined;
  if (isLinking && canLink)
    return (
      <Bar view={view} from={from} label="Link">
        <Address
          href={link?.href ?? ""}
          onDone={(href) => {
            setLinking(false);
            if (href !== undefined) run(setLink(href));
            else view.focus();
          }}
        />
      </Bar>
    );
  if (
    selection.empty &&
    link &&
    isOwn(link.href) &&
    liveIn(state) &&
    hasFocus(state)
  )
    return (
      <Bar key={from} view={view} from={from} label="Link">
        <Button
          kind="quiet"
          preventFocusOnPress
          onPress={() => run(showAsCard)}
        >
          Show as card
        </Button>
        <Button
          kind="quiet"
          preventFocusOnPress
          onPress={() => void chooseLink(view)}
        >
          Change…
        </Button>
      </Bar>
    );
  // While the pointer still selects, a bar would be in its way.
  if (!hasWords || isPressed || !hasFocus(state)) return null;
  return (
    <Bar key={from} view={view} from={from} label="Format">
      {formats.map(({ mark, name, icon, keys }) => (
        <ToggleButton
          key={mark}
          aria-label={name}
          preventFocusOnPress
          isSelected={state.doc.rangeHasMark(
            selection.from,
            selection.to,
            marks[mark],
          )}
          onChange={() => run(toggle(mark))}
          className={styles.format}
        >
          <Icon name={icon} />
          <span aria-hidden className={styles.tip}>
            {name} <kbd>{keys}</kbd>
          </span>
        </ToggleButton>
      ))}
      <ToggleButton
        aria-label="Link"
        preventFocusOnPress
        isSelected={link !== undefined}
        onChange={() =>
          liveIn(state) ? void chooseLink(view) : setLinking(true)
        }
        className={styles.format}
      >
        <Icon name="link" />
        <span aria-hidden className={styles.tip}>
          Link <kbd>⌘K</kbd>
        </span>
      </ToggleButton>
    </Bar>
  );
}

function Bar({
  view,
  from,
  label,
  children,
}: {
  readonly view: EditorView;
  readonly from: number;
  readonly label: string;
  readonly children: React.ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current!;
    const page = element.offsetParent?.getBoundingClientRect();
    if (!page) return;
    const { left, top, bottom } = view.coordsAtPos(from);
    const scale = scaleOf(element.offsetParent);
    const height = element.offsetHeight * scale;
    const width = element.offsetWidth * scale;
    const isBelow = top - height - 8 < topOfSight(element);
    const at = isBelow ? bottom + 8 : top - height - 8;
    const most = page.width - width;
    element.style.left = `${Math.max(0, Math.min(left - page.left, most)) / scale}px`;
    element.style.top = `${(at - page.top) / scale}px`;
  }, [view, from]);
  return (
    <Toolbar ref={bar} aria-label={label} className={styles.bar}>
      {children}
    </Toolbar>
  );
}

/** Where the part of the page starts that scrolls around an element. */
function topOfSight(element: Element) {
  for (
    let around = element.parentElement;
    around;
    around = around.parentElement
  )
    if (getComputedStyle(around).overflowY === "auto")
      return around.getBoundingClientRect().top;
  return 0;
}

/** Asks for the address of a link. An empty one takes the link away. */
function Address({
  href,
  onDone,
}: {
  readonly href: string;
  /** Gets nothing when the link stays as it was. */
  readonly onDone: (href?: string) => void;
}) {
  const [typed, setTyped] = useState(href);
  const [isWrong, setWrong] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const address = typed.trim();
    if (!address) return onDone("");
    const whole = typedAddress(address);
    if (whole) onDone(whole);
    else setWrong(true);
  }
  return (
    <form
      className={styles.link}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") onDone();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onDone();
      }}
    >
      <TextField
        aria-label="Address"
        value={typed}
        onChange={(address) => {
          setTyped(address);
          setWrong(false);
        }}
        autoFocus
        isInvalid={isWrong}
      >
        <Input placeholder="Paste or type an address" />
      </TextField>
      {isWrong && (
        <span role="alert" className={styles.wrong}>
          This is no web address.
        </span>
      )}
    </form>
  );
}
