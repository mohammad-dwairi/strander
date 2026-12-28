import type { ElementContent, Root, RootContent } from "hast";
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
import { Icon } from "../Icon";
import { drawTable, type TableWords } from "./drawTable";
import type { DrawnLook } from "./tableLooks";
import { Sequence } from "../diagram/Sequence";
import { isSequence } from "../diagram/source";
import { isLive, isOwn, LiveContext, type LivePart } from "./live";
import { type NoteKind, noteKinds } from "./boxes";
import { noteOfRecord, recordAt } from "./recordLinks";
import { FileLinksContext, fileOf, linesAt, noteOf } from "./fileLinks";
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
function FileLink({
  file,
  line,
  children,
}: {
  file: string;
  line?: number;
  children: ReactNode;
}) {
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
          onClick={() => links.open(file, line)}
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

/** The words of a link to a record, which open it where the text may do so and the record is there. */
function RecordLink({ href, children }: { href: string; children: ReactNode }) {
  const live = use(LiveContext);
  const ask = live?.ask;
  useEffect(() => ask?.([href]), [ask, href]);
  const state = live?.names.get(href);
  const words = typeof children === "string" ? children : "";
  return (
    <>
      {live && state ? (
        <button
          type="button"
          title={`Open ${state}`}
          className={styles.file}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => live.open(href)}
        >
          {children}
        </button>
      ) : (
        children
      )}
      <span className={styles.address}>{noteOfRecord(words, state)}</span>
    </>
  );
}

/** Keeps the addresses of Strander's own too, which `Address` would not show and nothing else follows. */
const urlTransform = (url: string) =>
  isOwn(url) ? url : defaultUrlTransform(url);

/** What is drawn in the place of the elements that would lead somewhere, load something or take a press. */
const elements: Components = {
  a: ({ node, href, children }: Props<"a">) => {
    const { dataFootnoteRef, dataFootnoteBackref } = node?.properties ?? {};
    if (dataFootnoteBackref !== undefined) return null;
    if (dataFootnoteRef) return children;
    const file = fileOf(href);
    if (file)
      return (
        <FileLink file={file} line={linesAt(href)?.from}>
          {children}
        </FileLink>
      );
    if (href && recordAt(href))
      return <RecordLink href={href}>{children}</RecordLink>;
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
  aside: ({ node, children }: Props<"aside">) => {
    const kind = node?.properties.dataNote as NoteKind;
    const { name, icon } = noteKinds[kind];
    return (
      <aside aria-label={name} data-note={kind}>
        <span className={styles.sign}>
          <Icon name={icon} />
        </span>
        {children}
      </aside>
    );
  },
  ol: ({ node, children, start }: Props<"ol">) => {
    const isSteps = node?.properties.dataSteps !== undefined;
    return isSteps ? (
      <ol data-steps="" aria-label="Walkthrough">
        {children}
      </ol>
    ) : (
      <ol start={start}>{children}</ol>
    );
  },
  details: Folded,
  summary: ({ children }: Props<"summary">) => (
    <summary data-title="">
      <span className={styles.sign}>
        <Icon name="chevron-right" />
      </span>
      {children}
    </summary>
  ),
  // One wider than its place scrolls in it, also by the keyboard.
  table: ({ node, children }: Props<"table">) => {
    const isComparison = node?.properties.dataComparison !== undefined;
    return (
      <div
        role="group"
        aria-label={isComparison ? "Comparison" : "Table"}
        tabIndex={0}
        data-comparison={isComparison || undefined}
        className={styles.table}
      >
        <table>{children}</table>
      </div>
    );
  },
  figure: ({ node, children }: Props<"figure">) => {
    const { dataLook, dataWords } = node?.properties ?? {};
    const words = JSON.parse(dataWords as string) as TableWords;
    return drawTable(dataLook as DrawnLook, words) ?? children;
  },
};

/** Whether every note is open, such as on paper, where nobody can open one. */
const Unfolded = createContext(false);

/** A note that opens and closes. */
function Folded({ node, children }: Props<"details">) {
  const isUnfolded = use(Unfolded);
  const { dataNote, dataFold } = node?.properties ?? {};
  return (
    <details
      // What the person opened or closed since is theirs, until another way to draw it is asked for.
      key={String(isUnfolded)}
      open={isUnfolded || dataFold === "+"}
      data-note={dataNote as string}
      data-fold={dataFold as string}
    >
      {children}
    </details>
  );
}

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

/** The paragraphs that stand in no other block but a step of a walkthrough. */
const Tops = createContext<ReadonlySet<unknown>>(new Set());

/** The blocks of a text where a link alone is drawn as what it leads to: those at its top, and those of a step. */
const topsOf = ({ children }: Root): readonly RootContent[] =>
  children.flatMap((node) =>
    node.type === "element" && node.properties.dataSteps !== undefined
      ? node.children.flatMap((step) =>
          step.type === "element" ? step.children : [],
        )
      : [node],
  );

/** A paragraph, or what it leads to when it is a link alone. */
function Paragraph({ node, children }: Props<"p">) {
  const live = use(LiveContext);
  const isTop = use(Tops).has(node);
  const part = live && isTop ? linkAlone(node) : undefined;
  const drawn = part && live?.draw(part);
  return drawn ? <div data-part="">{drawn}</div> : <p>{children}</p>;
}

/** The link that a paragraph is, when nothing else is in it. */
function linkAlone(node: Props<"p">["node"]): LivePart | undefined {
  const [link, ...others] = node?.children ?? [];
  if (link?.type !== "element" || link.tagName !== "a" || others.length > 0)
    return undefined;
  const { href } = link.properties;
  return typeof href === "string" && isLive(href)
    ? { href, words: wordsOf(link).trim() }
    : undefined;
}

/** A link of Strander in a text, with where it is written there. */
export interface PlacedLink extends LivePart {
  readonly from: number;
  readonly to: number;
}

/** The links of a text that lead to something of Strander: those that stand alone and are drawn as that, and the others. */
export function ownLinksIn(tree: Root) {
  const alone: PlacedLink[] = [];
  const others: PlacedLink[] = [];
  const add = (all: PlacedLink[], node: ElementContent, link: LivePart) => {
    const [from, to] = [node.position?.start, node.position?.end];
    if (from?.offset !== undefined && to?.offset !== undefined)
      all.push({ ...link, from: from.offset, to: to.offset });
  };
  const visit = (node: ElementContent) => {
    if (node.type !== "element") return;
    const { href } = node.properties;
    if (node.tagName === "a" && typeof href === "string" && isOwn(href))
      add(others, node, { href, words: wordsOf(node).trim() });
    else node.children.forEach(visit);
  };
  for (const node of topsOf(tree)) {
    if (node.type !== "element") continue;
    const link = node.tagName === "p" ? linkAlone(node) : undefined;
    if (link) add(alone, node, link);
    else visit(node);
  }
  return { alone, others };
}

const wordsOf = (node: ElementContent): string =>
  node.type === "element"
    ? node.children.map(wordsOf).join("")
    : node.type === "text"
      ? node.value
      : "";

const components: Components = {
  ...elements,
  p: Paragraph,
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
  /** Whether the notes that open and close are all open. */
  readonly isUnfolded?: boolean;
}

/** Draws what was read of a text already, or a part of it. */
export function MarkdownTree({
  tree,
  level,
  isLarge = false,
  isUnfolded = false,
}: MarkdownTreeProps) {
  const tops = useMemo(() => new Set<unknown>(tree && topsOf(tree)), [tree]);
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
      <Tops value={tops}>
        <div
          aria-busy={!drawn}
          data-large={isLarge || undefined}
          className={`selectable ${styles.text}`}
        >
          <Unfolded value={isUnfolded}>{drawn}</Unfolded>
        </div>
      </Tops>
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
