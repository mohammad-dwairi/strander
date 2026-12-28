import type { MarkdownProps } from "./markdown";
import { MarkdownTree } from "./markdown-tree";
import { Source } from "./source";
import { useTree } from "./tree";

export function Drawn({ text, level }: MarkdownProps) {
  const tree = useTree(text);
  if (tree === "refused") return <Source text={text} />;
  return (
    <MarkdownTree tree={tree === "waiting" ? undefined : tree} level={level} />
  );
}
