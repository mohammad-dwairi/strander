import type { Root } from "hast";
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import { components, Level, urlTransform } from "./elements";
import type { MarkdownProps } from "./markdown";
import styles from "./markdown.module.css";
import { Tops, topsOf } from "./tops";
import { Unfolded } from "./unfolded";

/** Gives the renderer a tree that was read before, in the place of the one it would read from its own source. */
const given = (tree: Root) => () => tree;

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
