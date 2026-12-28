import { baseKeymap, chainCommands } from "prosemirror-commands";
import { redo, undo } from "prosemirror-history";
import { undoInputRule } from "prosemirror-inputrules";
import { type Command, Plugin } from "prosemirror-state";
import { type ActionId, actionIn } from "../../keymap";
import {
  backspace,
  breakLine,
  duplicateBlock,
  enter,
  goBelow,
  indent,
  moveBlock,
  onBlock,
  outdent,
  selectBlock,
  toggle,
  toggleTaskAround,
  walk,
} from "../commands";
import { openLink } from "../links";
import { clearSelectedCells } from "../table";
import { enterSource } from "./enter-source";

/** What the person can give other keys to. The link is in `FormatBar.tsx`, which asks for its address. */
const actions: { readonly [Id in ActionId]?: Command } = {
  bold: toggle("strong"),
  italic: toggle("emphasis"),
  inlineCode: toggle("code"),
  strikethrough: toggle("strike"),
  duplicateBlock: onBlock(duplicateBlock),
  moveBlockUp: moveBlock(-1),
  moveBlockDown: moveBlock(1),
  openLink,
  tickTask: chainCommands(toggleTaskAround, goBelow, baseKeymap["Mod-Enter"]),
};

/** Without what `actions` has, which would stay on its first keys too. */
export const plainKeymap = Object.fromEntries(
  Object.entries(baseKeymap).filter(
    ([key]) => key !== "Mod-Enter" && key !== "Ctrl-Enter",
  ),
);

export const actionKeys = new Plugin({
  props: {
    attributes: { "data-keys": "text" },
    handleKeyDown(view, event) {
      const id = actionIn("text", event);
      const command = id && actions[id];
      return command?.(view.state, view.dispatch, view) ?? false;
    },
  },
});

/** The keys of every text, which stay as they are. */
export const keys: Record<string, Command> = {
  "Mod-z": undo,
  "Shift-Mod-z": redo,
  "Mod-y": redo,
  "Shift-Enter": breakLine,
  Enter: enter,
  Backspace: chainCommands(undoInputRule, backspace, baseKeymap.Backspace),
  Tab: indent,
  "Shift-Tab": outdent,
  Delete: chainCommands(clearSelectedCells, baseKeymap.Delete),
  Escape: selectBlock,
  ArrowDown: chainCommands(walk(1), enterSource(1), (state, dispatch, view) =>
    // Down from the last line of the last block.
    view?.endOfTextblock("down") ? goBelow(state, dispatch) : false,
  ),
  ArrowUp: chainCommands(walk(-1), enterSource(-1)),
};
