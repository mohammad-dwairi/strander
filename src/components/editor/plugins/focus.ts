import { Plugin, PluginKey } from "prosemirror-state";
import { slashKey } from "./slash";

const focusKey = new PluginKey<boolean>("focus");

/** Whether the person writes in it. The browser tells no view of the state about it. */
export const focus = new Plugin<boolean>({
  key: focusKey,
  state: {
    init: () => false,
    apply: (tr, before) =>
      (tr.getMeta(focusKey) as boolean | undefined) ?? before,
  },
  props: {
    handleDOMEvents: {
      focus: (view) => {
        view.dispatch(view.state.tr.setMeta(focusKey, true));
      },
      blur: (view) => {
        const tr = view.state.tr.setMeta(focusKey, false);
        view.dispatch(tr.setMeta(slashKey, "close"));
      },
    },
  },
});

export const hasFocus = (state: Parameters<typeof focusKey.getState>[0]) =>
  focusKey.getState(state) ?? false;
