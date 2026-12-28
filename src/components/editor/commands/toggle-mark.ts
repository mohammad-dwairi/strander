import { toggleMark } from "prosemirror-commands";
import { marks } from "../schema";

export const toggle = (name: Exclude<keyof typeof marks, "link" | "literal">) =>
  toggleMark(marks[name]);
