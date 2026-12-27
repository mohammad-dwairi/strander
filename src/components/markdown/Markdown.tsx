import type { Root } from "hast";
import {
  Component,
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
} from "react";
import ReactMarkdown, {
  type Components,
  defaultUrlTransform,
  type ExtraProps,
} from "react-markdown";
import { Sequence } from "../diagram/Sequence";
import { isSequence } from "../diagram/source";
import { FileLinksContext, fileOf, noteOf } from "./fileLinks";
import styles from "./Markdown.module.css";
import { useTree } from "./useTree";
import { webAddress } from "./webAddress";

export interface MarkdownProps {
  /** Markdown that a person or an AI session wrote. It is never trusted. */
  readonly text: string;
  /** The level of its largest headings: the text can stand under a title, or under the heading of a section. */
  readonly level: 2 | 3;
}

type Props<Tag extends keyof React.JSX.IntrinsicElements> =
  ComponentProps<Tag> & ExtraProps;

/**
 * The words of a link, and the web address it leads to when they do not say it. The page cannot open an address, so
 * nothing here can be pressed.
 */
function Address({ to, children }: { to?: string; children: ReactNode }) {
  const address = webAddress(to);
  const says =
    typeof children === "string" && [children, `${children}/`].includes(to!);
  return (
    <>
      {children}
      {address && !says && <span className={styles.address}> ({address})</span>}
    </>
  );
}

/** The words of a link to a file of the code, which open it where the text may do so and the file is there. */
function FileLink({ file, children }: { file: string; children: ReactNode }) {
  const links = use(FileLinksContext);
  const ask = links?.ask;
  useEffect(() => ask?.([file]), [ask, file]);
  const state = links?.states.get(file);
  const words = typeof children === "string" ? children : "";
  return (
    <>
      {links && state === "there" ? (
        <button
          type="button"
          title={`Open ${file}`}
          className={styles.file}
          // Around it can be a block that is there to be written in.
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => links.open(file)}
        >
          {children}
        </button>
      ) : (
        children
      )}
      <span className={styles.address}>{noteOf(file, words, state)}</span>
    </>
  );
}

/** Keeps the addresses of files of the code too, which `Address` would not show and nothing else follows. */
const urlTransform = (url: string) =>
  fileOf(url) ? url : defaultUrlTransform(url);

/** What is drawn in the place of the elements that would lead somewhere, load something or take a press. */
const elements: Components = {
  a: ({ node, href, children }: Props<"a">) => {
    const { dataFootnoteRef, dataFootnoteBackref } = node?.properties ?? {};
    if (dataFootnoteBackref !== undefined) return null;
    if (dataFootnoteRef) return children;
    const file = fileOf(href);
    if (file) return <FileLink file={file}>{children}</FileLink>;
    return <Address to={href}>{children}</Address>;
  },
  img: ({ src, alt }: Props<"img">) => (
    <Address to={src}>{alt || "Image"}</Address>
  ),
  input: ({ checked }: Props<"input">) => (
    <span
      role="img"
      aria-label={checked ? "Done" : "Not done"}
      data-checked={checked || undefined}
      className={styles.task}
    />
  ),
  pre: ({ node, children }: Props<"pre">) => {
    const sequence = sequenceIn(node);
    if (sequence !== undefined) return <Sequence text={sequence} />;
    return <pre>{children}</pre>;
  },
  // One wider than its place scrolls in it, also by the keyboard.
  table: ({ children }: Props<"table">) => (
    <div role="group" aria-label="Table" tabIndex={0} className={styles.table}>
      <table>{children}</table>
    </div>
  ),
};

/** The text of a block of code when it is a sequence diagram, which is drawn and not shown as code. */
function sequenceIn(node: Props<"pre">["node"]) {
  const [code] = node?.children ?? [];
  if (code?.type !== "element" || code.tagName !== "code") return undefined;
  const { className } = code.properties;
  if (!Array.isArray(className) || !className.includes("language-mermaid"))
    return undefined;
  const text = code.children
    .map((child) => (child.type === "text" ? child.value : ""))
    .join("");
  return isSequence(text) ? text : undefined;
}

const Level = createContext<MarkdownProps["level"]>(2);

/** One of two looks for a heading, so that no text brings a size of its own. */
function headingOf(depth: number) {
  return function Heading({ children }: { children?: ReactNode }) {
    const Tag = use(Level) === 2 && depth <= 2 ? "h2" : "h3";
    return <Tag>{children}</Tag>;
  };
}

const components: Components = {
  ...elements,
  h1: headingOf(1),
  h2: headingOf(2),
  h3: headingOf(3),
  h4: headingOf(4),
  h5: headingOf(5),
  h6: headingOf(6),
};

/** Gives the renderer a tree that was read before, in the place of the one it would read from its own source. */
const given = (tree: Root) => () => tree;

/** Shows the text as it was written when it could not be drawn, so that it never takes the window with it. */
class SourceOnFailure extends Component<
  { readonly text: string; readonly children: ReactNode },
  { failed?: string }
> {
  state: { failed?: string } = {};

  static getDerivedStateFromError() {
    return { failed: "" };
  }

  componentDidCatch() {
    this.setState({ failed: this.props.text });
  }

  render() {
    const { text, children } = this.props;
    const { failed } = this.state;
    return failed === "" || failed === text ? <Source text={text} /> : children;
  }
}

/** A text as it was written, in the place of one that cannot be drawn. */
export function Source({ text }: { readonly text: string }) {
  return (
    <div className={styles.text}>
      <p className={styles.address}>
        Strander could not lay this text out, so it is shown as it was written.
      </p>
      <pre>{text}</pre>
    </div>
  );
}

export interface MarkdownTreeProps {
  /** What was read of a text, or nothing while it is read. */
  readonly tree?: Root;
  readonly level: MarkdownProps["level"];
  /** Whether it is read from afar: every size follows the size of the letters around it. */
  readonly isLarge?: boolean;
}

/** Draws what was read of a text already, or a part of it. */
export function MarkdownTree({
  tree,
  level,
  isLarge = false,
}: MarkdownTreeProps) {
  const drawn = useMemo(
    () =>
      tree && (
        <ReactMarkdown
          rehypePlugins={[[given, tree]]}
          components={components}
          urlTransform={urlTransform}
        />
      ),
    [tree],
  );
  return (
    <Level value={level}>
      <div
        aria-busy={!drawn}
        data-large={isLarge || undefined}
        className={`selectable ${styles.text}`}
      >
        {drawn}
      </div>
    </Level>
  );
}

function Drawn({ text, level }: MarkdownProps) {
  const tree = useTree(text);
  if (tree === "refused") return <Source text={text} />;
  return (
    <MarkdownTree tree={tree === "waiting" ? undefined : tree} level={level} />
  );
}

/**
 * Draws Markdown, which only this file may. The text says what is a heading, a list or a table, and never how one
 * looks. Nothing in it acts: HTML is text, no image is loaded, and no link can be followed but one to a file of the code,
 * in a text of the person’s own project.
 */
export function Markdown(props: MarkdownProps) {
  return (
    <SourceOnFailure text={props.text}>
      <Drawn {...props} />
    </SourceOnFailure>
  );
}
