import type { EditorState } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import type { Offer } from "../kinds";
import { slashKey } from "../plugins";
import { Kinds } from "./kinds";

export interface SlashMenuProps {
  readonly view: EditorView;
  readonly state: EditorState;
  readonly offer: Offer;
}

/**
 * The kinds of block that can be added where "/" was typed. The cursor stays in the text, where the person goes on typing
 * to find one, so this is no menu of React Aria, which would take the focus: the text itself hears the keys.
 */
export function SlashMenu({ view, state, offer }: SlashMenuProps) {
  const slash = slashKey.getState(state);
  return slash ? (
    <Kinds key={slash.from} view={view} offer={offer} {...slash} />
  ) : null;
}
