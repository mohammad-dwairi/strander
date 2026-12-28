import type { Root } from "mdast";
import {
  type Command,
  EditorState,
  NodeSelection,
  Selection,
  TextSelection,
} from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import {
  type KeyboardEvent,
  type MouseEvent,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "../Button";
import { Markdown } from "../markdown/Markdown";
import { isOwn, LiveContext, type LivePart } from "../markdown/live";
import markdown from "../markdown/Markdown.module.css";
import { useSyntax } from "../markdown/useTree";
import { WritingField } from "../WritingField";
import { BlockHandle } from "./BlockHandle";
import styles from "./Editor.module.css";
import { FileLinksContext } from "../markdown/fileLinks";
import { FormatBar } from "./FormatBar";
import { changePart, linkAlone, linkAt, replacePart, showAs } from "./commands";
import type { Level } from "./kinds";
import { LinkMenu } from "./LinkMenu";
import { LiveView } from "./LiveView";
import {
  chooseLink,
  linkedFiles,
  linkedRecords,
  openLink,
  setLinks,
} from "./links";
import { mark } from "./marked";
import { pluginsFor, slashKey, writeBelow } from "./plugins";
import { open } from "./read";
import { SlashMenu } from "./SlashMenu";
import { SourceView } from "./SourceView";
import { createWriter } from "./write";

export interface EditorProps {
  /** Names the text to assistive technology. */
  readonly label: string;
  /** Markdown, as it is kept. */
  readonly text: string;
  readonly onChange: (text: string) => void;
  /** The level of its largest headings, as in `Markdown`. */
  readonly level: Level;
  /** What an empty text asks for. */
  readonly placeholder: string;
  readonly maxLength: number;
  /** Whether each line stays one, for a text that was never written as Markdown. */
  readonly keepsLines?: boolean;
  /** Whether it can be presented, so that a person may say where a new screen starts. */
  readonly hasScreens?: boolean;
  /** Whether it is all of the page, so that a press anywhere below it goes on writing. */
  readonly isPage?: boolean;
  /** Whether it is in a small box that can be zoomed: there it has no handles beside its blocks, only their keys. */
  readonly isInCard?: boolean;
  /** Where on the screen the cursor starts, and at the end of a text that says none. */
  readonly startsAt?: { readonly x: number; readonly y: number } | "end";
  /** Whether it takes the focus once it is there, unless the person writes in another field by then. */
  readonly autoFocus?: boolean;
  /** The letters of the sentences that are marked, as `newSentences` gives them. */
  readonly marked?: ReadonlySet<string>;
}

/**
 * A text that looks finished while it is written. It is Markdown before and after: what nobody changes stays sign for
 * sign, and the text says what is a heading or a list and never how one looks. Nothing in it acts but a link to a file of
 * the code, as in `Markdown`.
 */
export function Editor({ text, onChange, ...props }: EditorProps) {
  const [opened, setOpened] = useState({ text, turn: 0 });
  const written = useRef(text);
  // Any other text than the one that was written here last comes from elsewhere, and is opened anew.
  useLayoutEffect(() => {
    if (text === written.current) return;
    written.current = text;
    setOpened(({ turn }) => ({ text, turn: turn + 1 }));
  }, [text]);
  const syntax = useSyntax(opened.text);
  const write = (text: string) => {
    written.current = text;
    onChange(text);
  };
  if (syntax === "waiting") return <div aria-busy className={styles.waiting} />;
  if (syntax === "refused")
    return <Plain key={opened.turn} {...props} text={text} onChange={write} />;
  return (
    <Surface
      key={opened.turn}
      {...props}
      text={opened.text}
      syntax={syntax}
      onChange={write}
    />
  );
}

/** Does something with the live part that is drawn in a place, if it is still there. */
function atPart(
  view: EditorView,
  place: HTMLElement,
  command: (at: number) => Command,
) {
  let found: number | undefined;
  view.state.doc.forEach((_, at) => {
    if (view.nodeDOM(at) === place) found = at;
  });
  if (found !== undefined) command(found)(view.state, view.dispatch);
  view.focus();
}

/** A text that would hold the window as an editor: to read, or to write with its signs. */
function Plain({ label, text, onChange, level, maxLength }: EditorProps) {
  const [isWriting, setWriting] = useState(false);
  if (isWriting)
    return (
      <WritingField
        label={label}
        value={text}
        onChange={onChange}
        maxLength={maxLength}
        autoFocus
      />
    );
  return (
    <div className={styles.plain}>
      <Markdown text={text} level={level} />
      <Button onPress={() => setWriting(true)}>Edit as plain text</Button>
    </div>
  );
}

interface SurfaceProps extends EditorProps {
  readonly syntax: Root;
}

function Surface({
  label,
  text,
  syntax,
  onChange,
  level,
  placeholder,
  maxLength,
  keepsLines = false,
  hasScreens = false,
  isPage = false,
  isInCard = false,
  startsAt,
  autoFocus = false,
  marked,
}: SurfaceProps) {
  const live = use(LiveContext);
  const [{ opened, state: first }] = useState(() => {
    const read = { keepsLines, hasLive: live !== undefined };
    const opened = open(text, syntax, read);
    const plugins = pluginsFor({
      ...read,
      level,
      hasScreens,
      placeholder,
    });
    return { opened, state: EditorState.create({ doc: opened.doc, plugins }) };
  });
  const [hadFocus] = useState(autoFocus);
  const [start] = useState(isInCard ? "end" : startsAt);
  const [view, setView] = useState<EditorView>();
  const [state, setState] = useState(first);
  const [isFull, setFull] = useState(false);
  const [drawings, setDrawings] = useState<
    ReadonlyMap<HTMLElement, string | LivePart>
  >(new Map());
  const tell = useRef({ onChange, maxLength });
  useLayoutEffect(() => {
    tell.current = { onChange, maxLength };
  });

  const mount = useCallback(
    (host: HTMLDivElement) => {
      const write = createWriter(opened.origins);
      let now = write(first.doc);
      const draw = (place: HTMLElement, text?: string) =>
        setDrawings((before) => {
          const next = new Map(before);
          if (text === undefined) next.delete(place);
          else next.set(place, `${text}\n\n${opened.definitions}`);
          return next;
        });
      const drawPart = (place: HTMLElement, part?: LivePart) =>
        setDrawings((before) => {
          const next = new Map(before);
          if (part === undefined) next.delete(place);
          else next.set(place, part);
          return next;
        });
      const view = new EditorView(host, {
        state: first,
        nodeViews: {
          heading: (node) => {
            const isLarge = level === 2 && (node.attrs.level as number) <= 2;
            const dom = document.createElement(isLarge ? "h2" : "h3");
            return { dom, contentDOM: dom };
          },
          live: (node) => new LiveView(node, drawPart),
          source: (node, view, getPos) =>
            new SourceView(node, view, getPos, draw),
        },
        attributes: (state) => {
          const slash = slashKey.getState(state);
          return {
            class: `selectable ${markdown.text} ${styles.text}`,
            role: "textbox",
            "aria-multiline": "true",
            "aria-label": label,
            ...(slash && {
              "aria-controls": styles.kinds,
              "aria-activedescendant": `${styles.kinds}-${slash.chosen}`,
            }),
          };
        },
        dispatchTransaction(tr) {
          const next = view.state.apply(tr);
          if (tr.docChanged) {
            const text = write(next.doc);
            const { onChange, maxLength } = tell.current;
            const isOver = text.length > maxLength && text.length > now.length;
            setFull(isOver);
            if (isOver) return;
            view.updateState(next);
            if (text !== now) onChange(text);
            now = text;
          } else view.updateState(next);
          setState(view.state);
        },
      });
      setView(view);
      // In the next frame, after a dialog that closes has given the focus back to what opened it.
      const frame = requestAnimationFrame(() => {
        const isWriting = document.activeElement?.matches(
          "input, textarea, [contenteditable=true]",
        );
        if (!hadFocus || isWriting) return;
        if (start) {
          const { doc, tr } = view.state;
          const at =
            start !== "end" &&
            view.posAtCoords({ left: start.x, top: start.y });
          view.dispatch(
            tr.setSelection(
              at ? Selection.near(doc.resolve(at.pos)) : Selection.atEnd(doc),
            ),
          );
        }
        view.focus();
      });
      return () => {
        cancelAnimationFrame(frame);
        setView(undefined);
        view.destroy();
      };
    },
    [first, hadFocus, start, label, level, opened],
  );

  useEffect(() => {
    if (view) mark(view, marked);
  }, [view, marked]);

  /** Where the menu of the link that the cursor is in was asked for. */
  const [optionsAt, setOptionsAt] = useState<{ x: number; y: number }>();
  const link = optionsAt && linkAt(state);
  const run = (command: Command) => {
    if (!view) return;
    command(view.state, view.dispatch);
    view.focus();
  };
  function onClick({ target }: MouseEvent) {
    const button = (target as Element).closest("[data-link-options]");
    if (!view || !button || !view.dom.contains(button)) return;
    const { left, bottom } = button.getBoundingClientRect();
    const { doc, tr } = view.state;
    const at = view.posAtDOM(button, 0);
    view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(at), -1)));
    view.focus();
    setOptionsAt({ x: left, y: bottom });
  }
  /** ⇧F10 opens the menu of the link that the cursor is in, or of the part that is selected. */
  function onKeyDown(event: KeyboardEvent) {
    const isAsked =
      (event.key === "F10" && event.shiftKey) || event.key === "ContextMenu";
    if (!view || !live || !isAsked) return;
    const { selection } = view.state;
    if (selection instanceof NodeSelection) {
      const button = (view.nodeDOM(selection.from) as Element).querySelector(
        "[data-part-options]",
      );
      if (!(button instanceof HTMLElement)) return;
      event.preventDefault();
      button.click();
    } else if (isOwn(linkAt(view.state)?.href)) {
      event.preventDefault();
      const { left, bottom } = view.coordsAtPos(selection.from);
      setOptionsAt({ x: left, y: bottom });
    }
  }

  const files = use(FileLinksContext);
  const ask = files?.ask;
  useEffect(() => ask?.(linkedFiles(state.doc)), [ask, state.doc]);
  const askNames = live?.ask;
  useEffect(() => askNames?.(linkedRecords(state.doc)), [askNames, state.doc]);
  useEffect(() => {
    if (view) setLinks(view, files, live);
  }, [view, files, live]);

  function onMouseDown(event: MouseEvent) {
    if (!view || event.button !== 0) return;
    const { bottom } = view.dom.lastElementChild!.getBoundingClientRect();
    const isInText = view.dom.contains(event.target as Node);
    const isAround = event.target === event.currentTarget || isInText;
    if (!isPage || !isAround || event.clientY <= bottom) return;
    event.preventDefault();
    writeBelow(view);
  }

  return (
    <div
      className={styles.surface}
      data-page={isPage || undefined}
      data-in-card={isInCard || undefined}
      onMouseDown={onMouseDown}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <div ref={mount} />
      {view && (
        <>
          {!isInCard && <BlockHandle view={view} state={state} level={level} />}
          <SlashMenu
            view={view}
            state={state}
            offer={{ level, hasScreens, hasLive: live !== undefined }}
          />
          <FormatBar view={view} state={state} />
          {link && (
            <LinkMenu
              at={optionsAt}
              href={link.href}
              words={state.doc.textBetween(link.from, link.to)}
              isInText={!linkAlone(state)}
              onOpen={openLink(state) ? () => run(openLink) : undefined}
              onShow={
                showAs("whole")(state)
                  ? (form) => form !== "link" && run(showAs(form))
                  : undefined
              }
              onReplace={() => void chooseLink(view)}
              onClose={() => setOptionsAt(undefined)}
            />
          )}
        </>
      )}
      {isFull && (
        <p role="status" className={styles.full}>
          There is no more room here: this text holds{" "}
          {maxLength.toLocaleString("en")} characters at most.
        </p>
      )}
      {[...drawings].map(([place, drawing], key) =>
        createPortal(
          typeof drawing === "string" ? (
            <Markdown text={drawing} level={level} />
          ) : (
            live?.draw(drawing, {
              onChange: (href) =>
                view && atPart(view, place, (at) => changePart(at, href)),
              onReplace: () =>
                void live.choose(drawing.href).then((link) => {
                  if (link && view && !view.isDestroyed)
                    atPart(view, place, (at) => replacePart(at, link));
                }),
            })
          ),
          place,
          `${key}`,
        ),
      )}
    </div>
  );
}
