import { Picture, Words } from "../../components/diagram/Picture";
import { LINE, linesIn, widthOf } from "../../components/diagram/textSize";
import type { GroupNode } from "../../ipc/types/GroupNode";
import type { ShapeNode } from "../../ipc/types/ShapeNode";
import type { Parts } from "./boardState";
import {
  type Box,
  boundsOf,
  curveBetween,
  type EndAt,
  endsOf,
  goesBack,
  type Point,
  shiftsOf,
} from "./geometry";
import styles from "./GraphPicture.module.css";
import { Curve } from "./Lines";
import type { Most } from "./mermaid/diagram";
import { readDiagram } from "./mermaid/read";
import { hasRows, isBare, outlineOf } from "./shapes";

/** From the top of a line of words down to where they stand. */
const BASE = 13.5;
/** How much is drawn in a text, so that no text holds the window. A larger one needs a canvas, where a person can look around. */
const inText: Most = { parts: 100, lines: 200, place: "a diagram in a text" };

/** Words cut off where their room ends. */
function cut(words: string, room: number) {
  if (widthOf(words) <= room) return words;
  let end = words.length;
  while (end > 1 && widthOf(`${words.slice(0, end)}…`) > room) end -= 1;
  return `${words.slice(0, end)}…`;
}

/** The words on a shape without rows, where the canvas has them. */
function Name({ node }: { readonly node: ShapeNode }) {
  const { shape, name, width, height } = node;
  const isNote = shape === "note";
  const lines = linesIn(name, isNote ? 220 : 190);
  const high = lines.length * LINE;
  const top =
    shape === "actor"
      ? height - high
      : (height - high) / 2 + (shape === "database" ? 4 : 0);
  return (
    <Words
      lines={lines}
      x={isNote ? 18 : width / 2}
      y={top + BASE}
      anchor={isNote ? "start" : "middle"}
    />
  );
}

/** The name of a class or a table with its rows below it, each part under a line. */
function Rows({ node }: { readonly node: ShapeNode }) {
  const { shape, name, stereotype, fields, methods, width } = node;
  const room = width - 28;
  const head = (stereotype ? 2 : 1) * LINE + 16;
  // A class with operations alone has the empty place of its attributes no more than on a canvas.
  const parts = [fields, ...(shape === "class" ? [methods] : [])].filter(
    (rows) => rows.length > 0,
  );
  const tops = parts.map((_, index) =>
    parts
      .slice(0, index)
      .reduce((top, rows) => top + rows.length * LINE + 15, head),
  );
  return (
    <>
      <path
        className={styles.title}
        d={`M0,${head}V6a6,6 0 0 1 6,-6H${width - 6}a6,6 0 0 1 6,6V${head}Z`}
      />
      {stereotype && (
        <Words
          lines={[cut(`«${stereotype}»`, room)]}
          x={width / 2}
          y={8 + BASE}
        />
      )}
      <g className={styles.name}>
        <Words
          lines={[cut(name, room)]}
          x={width / 2}
          y={8 + (stereotype ? LINE : 0) + BASE}
        />
      </g>
      {parts.map((rows, index) => (
        <g key={index}>
          <path className={styles.rule} d={`M0,${tops[index]}H${width}`} />
          <Words
            lines={rows.map((row) => cut(row, room))}
            x={14}
            y={tops[index] + 8 + BASE}
            anchor="start"
          />
        </g>
      ))}
    </>
  );
}

function Shape({ node }: { readonly node: ShapeNode }) {
  const { shape, x, y, width, height } = node;
  const { body, marks } = outlineOf(shape, width, height);
  return (
    <g data-shape={shape} transform={`translate(${x} ${y})`}>
      <path className={styles.body} d={body} />
      {hasRows(shape) && <Rows node={node} />}
      {marks && <path className={styles.marks} d={marks} />}
      {!hasRows(shape) && !isBare(shape) && <Name node={node} />}
    </g>
  );
}

function Group({ node }: { readonly node: GroupNode }) {
  const { label, x, y, width, height } = node;
  return (
    <>
      <rect className={styles.group} rx="8" {...{ x, y, width, height }} />
      <g className={styles.name}>
        <Words
          lines={[cut(label, Math.max(width, 80))]}
          x={x + 2}
          y={y - 8}
          anchor="start"
        />
      </g>
    </>
  );
}

/** Where the words beside an end of a line stand, off its node and off the line. */
function besideEnd({ point, side }: EndAt, isBack: boolean) {
  const isUpright = side === "top" || side === "bottom";
  const isLeft = isUpright ? !isBack : side === "left";
  const isAbove = isUpright ? side === "top" : !isBack;
  return {
    x: point.x + (isLeft ? -10 : 10),
    y: point.y + (isAbove ? -10 : BASE + 6),
    anchor: isLeft ? ("end" as const) : ("start" as const),
  };
}

/** The room that words take which stand at a point. */
function boxOfWords(
  lines: readonly string[],
  { x, y }: Point,
  anchor: "start" | "middle" | "end",
): Box {
  const width = Math.max(...lines.map(widthOf));
  const by = { start: 0, middle: width / 2, end: width }[anchor];
  return { x: x - by, y: y - BASE, width, height: lines.length * LINE };
}

/** What is drawn of a line, and the room that it takes. */
function lineOf(
  edge: Parts["edges"][number],
  boxes: ReadonlyMap<string, Box>,
  shifts: ReturnType<typeof shiftsOf>,
) {
  const ends = endsOf(
    edge,
    boxes.get(edge.fromNode)!,
    boxes.get(edge.toNode)!,
    shifts.get(edge.id),
  );
  const { middle } = curveBetween(ends.from, ends.to, edge.bends);
  const lines = edge.label ? linesIn(edge.label, 200) : [];
  const label = lines.length > 0 && {
    lines,
    x: middle.x,
    y: middle.y - (lines.length * LINE) / 2 + BASE,
  };
  const beside = (["from", "to"] as const).flatMap((end) => {
    const words = end === "from" ? edge.fromLabel : edge.toLabel;
    return words
      ? {
          lines: [words],
          ...besideEnd(ends[end], goesBack(ends, edge.bends, end)),
        }
      : [];
  });
  const around = [middle, ...edge.bends].map(({ x, y }): Box => ({
    x: x - 4,
    y: y - 4,
    width: 8,
    height: 8,
  }));
  return {
    edge,
    ends,
    label,
    beside,
    room: [
      ...around,
      ...(label ? [boxOfWords(label.lines, label, "middle")] : []),
      ...beside.map((words) => boxOfWords(words.lines, words, words.anchor)),
    ],
  };
}

/** What a diagram shows, in words. */
function nameOf({ nodes }: Parts) {
  const names = nodes.flatMap((node) =>
    node.type === "shape" && node.name ? node.name.replace(/\s+/g, " ") : [],
  );
  const more = names.length - 20;
  return `Diagram of ${names.slice(0, 20).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}

/** A diagram as a picture in a text, with the shapes and the layout that a canvas gives it. */
function GraphPicture({ parts }: { readonly parts: Parts }) {
  const { nodes, edges } = parts;
  const boxes = new Map(nodes.map((node) => [node.id, node]));
  const shifts = shiftsOf({ nodes, edges });
  const lines = edges.map((edge) => lineOf(edge, boxes, shifts));
  const groups = nodes.filter((node) => node.type === "group");
  const all = boundsOf([
    ...nodes,
    ...groups.map(({ x, y, width, label }) => ({
      x,
      y: y - 26,
      width: Math.max(width, Math.min(80, widthOf(label))),
      height: 26,
    })),
    ...lines.flatMap(({ room }) => room),
  ])!;
  return (
    <Picture
      label={nameOf(parts)}
      // The edge of a shape is drawn half outside of it.
      box={{
        x: all.x - 2,
        y: all.y - 2,
        width: all.width + 4,
        height: all.height + 4,
      }}
    >
      {groups.map((node) => (
        <Group key={node.id} node={node} />
      ))}
      {lines.map(({ edge, ends }) => (
        <g key={edge.id} className={styles.line}>
          <Curve {...ends} bends={edge.bends} style={edge.style} />
        </g>
      ))}
      {nodes.map(
        (node) => node.type === "shape" && <Shape key={node.id} node={node} />,
      )}
      {lines.map(({ edge, label, beside }) => (
        <g key={edge.id}>
          {label && (
            <>
              <LabelGround {...label} />
              <Words {...label} />
            </>
          )}
          {beside.map((words, index) => (
            <Words key={index} {...words} />
          ))}
        </g>
      ))}
    </Picture>
  );
}

/** What keeps a line from going through its words. */
function LabelGround({
  lines,
  ...at
}: Point & { readonly lines: readonly string[] }) {
  const { x, y, width, height } = boxOfWords(lines, at, "middle");
  return (
    <rect
      className={styles.ground}
      rx="4"
      x={x - 6}
      y={y - 1}
      width={width + 12}
      height={height + 2}
    />
  );
}

/** Reads a diagram that is written in a text as Mermaid, and draws it. */
export function drawGraph(text: string) {
  return <GraphPicture parts={readDiagram(text, inText)} />;
}
