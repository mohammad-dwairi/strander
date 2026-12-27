import { drawSequence } from "../../../components/diagram/drawSequence";
import { withoutFence } from "../../../components/diagram/source";
import { GRID } from "../geometry";

/** The room that a card has around its text. */
const AROUND = { x: 2 * 18, y: 2 * 14 } as const;

const up = (value: number) => Math.ceil(value / GRID) * GRID;

/** The text of a card that shows a sequence diagram, and the size that shows it whole. */
export function sequenceCard(text: string) {
  const { width, height } = drawSequence(text);
  return {
    text: `\`\`\`mermaid\n${withoutFence(text).trim()}\n\`\`\``,
    width: up(width + AROUND.x),
    height: up(height + AROUND.y),
  };
}
