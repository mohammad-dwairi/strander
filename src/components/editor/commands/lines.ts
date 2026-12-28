import { setBlockType } from "prosemirror-commands";
import type { Attrs } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { isTextLine, nodes } from "../schema";
import { inTurn } from "./in-turn";
import { flatten } from "./lists";

export const line = (type: "paragraph" | "heading", attrs?: Attrs) =>
  inTurn(flatten, setBlockType(nodes[type], attrs));

/** A block that is no line of words stays what it is. */
export const onLines =
  (command: Command): Command =>
  (state, dispatch, view) =>
    isTextLine(state.selection.$from.parent.type) &&
    command(state, dispatch, view);
