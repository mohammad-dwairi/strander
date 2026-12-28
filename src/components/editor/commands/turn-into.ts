import { chainCommands, setBlockType, wrapIn } from "prosemirror-commands";
import type { Command } from "prosemirror-state";
import { nodes } from "../schema";
import { toWalkthrough } from "../steps";
import { insertTable } from "../table";
import type { BlockKind } from "./block-kind";
import { box, note } from "./boxes";
import { inTurn } from "./in-turn";
import { insert } from "./insert";
import { insertDiagram } from "./insert-diagram";
import { line, onLines } from "./lines";
import { flatten, inList, setTask } from "./lists";

export const turnInto: Record<BlockKind, Command> = {
  text: chainCommands(
    onLines(line("paragraph")),
    setBlockType(nodes.paragraph),
  ),
  heading: onLines(line("heading", { level: 2 })),
  "small-heading": onLines(line("heading", { level: 3 })),
  bullets: onLines(
    inTurn(setBlockType(nodes.paragraph), inList("bullet_list"), setTask(null)),
  ),
  numbers: onLines(
    inTurn(
      setBlockType(nodes.paragraph),
      inList("ordered_list"),
      setTask(null),
    ),
  ),
  tasks: onLines(
    inTurn(
      setBlockType(nodes.paragraph),
      inList("bullet_list"),
      setTask(false),
    ),
  ),
  quote: onLines(
    inTurn(flatten, setBlockType(nodes.paragraph), wrapIn(nodes.blockquote)),
  ),
  code: onLines(inTurn(flatten, setBlockType(nodes.code_block))),
  note: note("note"),
  tip: note("tip"),
  warning: note("warning"),
  "folded-note": note("note", "-"),
  answer: box(nodes.answer),
  walkthrough: toWalkthrough,
  table: insertTable("table"),
  comparison: insertTable("comparison"),
  chart: insertTable("bars"),
  "key-numbers": insertTable("numbers"),
  phases: insertTable("phases"),
  diagram: insertDiagram,
  line: insert(nodes.rule),
  "screen-break": insert(nodes.screen_break),
};

export const isBlockKind = (id: string): id is BlockKind =>
  Object.hasOwn(turnInto, id);
