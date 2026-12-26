import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  wrappingInputRule,
} from "prosemirror-inputrules";
import type { MarkType } from "prosemirror-model";
import type { Command, EditorState, Transaction } from "prosemirror-state";
import { webAddress } from "../markdown/webAddress";
import { turnInto } from "./commands";
import type { Level } from "./kinds";
import { marks, nodes, taskAttrs } from "./schema";

/** Words between two signs, such as `**bold**`, once the second sign is there. */
const between = (sign: string, mark: MarkType) => {
  const one = `\\${[...sign].join("\\")}`;
  const no = `[^\\s\\${sign[0]}]`;
  return new RegExpRule(
    new RegExp(`(?:^|[\\s(])${one}(${no}(?:[^\\${sign[0]}]*${no})?)${one}$`),
    sign,
    mark,
  );
};

class RegExpRule extends InputRule {
  constructor(match: RegExp, sign: string, mark: MarkType) {
    super(
      match,
      (state, found, start, end) => {
        const open = start + found[0].indexOf(sign);
        const { tr } = state;
        // The last letter of the second sign is typed, and not in the text yet.
        tr.delete(end - sign.length + 1, end);
        tr.delete(open, open + sign.length);
        tr.addMark(open, open + found[1].length, mark.create());
        return tr.removeStoredMark(mark);
      },
      { inCodeMark: false },
    );
  }
}

const link = new InputRule(
  /\[([^[\]]+)\]\(([^\s()]+)\)$/,
  (state, [, words, href], start, end) =>
    webAddress(href)
      ? state.tr.replaceWith(
          start,
          end,
          state.schema.text(words, [marks.link.create({ href })]),
        )
      : null,
  { inCodeMark: false },
);

/** What a command makes of the line once the signs at its start are gone. */
function afterSigns(
  state: EditorState,
  start: number,
  end: number,
  command: Command,
): Transaction {
  const tr = state.tr.delete(start, end);
  command(state.apply(tr), (step) =>
    step.steps.forEach((each) => tr.step(each)),
  );
  return tr;
}

const task = new InputRule(/^\[( |x|)\]\s$/i, (state, found, start, end) => {
  const { $from } = state.selection;
  if ($from.parent.type !== nodes.paragraph) return null;
  const isDone = found[1].toLowerCase() === "x";
  const tr = afterSigns(state, start, end, turnInto.tasks);
  const { $from: $in } = tr.selection;
  const depth = $in.depth - 1;
  if ($in.node(depth).type !== nodes.list_item) return null;
  return tr.setNodeMarkup($in.before(depth), null, taskAttrs(isDone));
});

// macOS makes one long dash of the first two.
const rule = new InputRule(/^(?:---|—-)$/, (state, _, start, end) => {
  const { $from } = state.selection;
  if ($from.depth !== 1 || $from.parent.content.size !== end - start)
    return null;
  return state.tr
    .replaceWith($from.before(), $from.after(), [
      nodes.rule.create(),
      nodes.paragraph.create(),
    ])
    .scrollIntoView();
});

/** The signs of Markdown, each of which becomes what it stands for as soon as it is typed. */
export const markdownRules = (level: Level) =>
  inputRules({
    rules: [
      textblockTypeInputRule(/^(#{1,6})\s$/, nodes.heading, ([, signs]) => ({
        level: Math.max(level, Math.min(signs.length, 3)),
      })),
      wrappingInputRule(/^[-*+]\s$/, nodes.bullet_list),
      wrappingInputRule(
        /^(\d{1,9})[.)]\s$/,
        nodes.ordered_list,
        ([, start]) => ({ start: Number(start) }),
        ([, start], before) =>
          before.childCount + (before.attrs.start as number) === Number(start),
      ),
      wrappingInputRule(/^>\s$/, nodes.blockquote),
      textblockTypeInputRule(/^```$/, nodes.code_block),
      task,
      rule,
      link,
      between("**", marks.strong),
      between("__", marks.strong),
      between("~~", marks.strike),
      between("*", marks.emphasis),
      between("_", marks.emphasis),
      between("`", marks.code),
    ],
  });
