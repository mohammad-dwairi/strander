import { readSyntaxAside } from "./read-aside";
import { readSyntax } from "./tree";
import { useRead } from "./use-tree";

/** What a text says, for the editor. */
export const useSyntax = (text: string) =>
  useRead(text, readSyntax, readSyntaxAside);
