import { expect, it } from "vitest";
import css from "./tokens.css?raw";

const tokens = Object.fromEntries(
  [...css.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
);

function luminance(name: string) {
  const hex = tokens[name];
  if (!hex) throw new Error(`There is no colour token ${name}.`);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = parseInt(hex.slice(start, start + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string) {
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

const grounds = [
  "bg-frame",
  "bg-panel",
  "bg-raised",
  "bg-tab",
  "bg-row-hover",
  "bg-row-selected",
  "bg-frame-hover",
  "bg-button-hover",
];
const glows = [
  "glow-home",
  "glow-teal",
  "glow-purple",
  "glow-red",
  "glow-blue",
];

/** Every colour of the terminal but black, which a program draws grounds with. */
const ofTerminal = Object.keys(tokens).filter(
  (name) => name.startsWith("term-") && name !== "term-black",
);

/** The words of code, which are read on the line that has the cursor too. */
const ofCode = Object.keys(tokens).filter(
  (name) =>
    name.startsWith("code-") &&
    !["line", "selection", "match", "found"].includes(name.slice(5)),
);

const ofCanvas = ["red", "orange", "yellow", "green", "cyan", "purple"].map(
  (name) => `canvas-${name}`,
);
const cards = ofCanvas.map((name) => `${name}-ground`);

type Pair = [ink: string, least: number, on: string[]];

it.each<Pair>([
  ["text-strong", 4.5, [...grounds, ...glows, ...cards]],
  ["text-default", 4.5, [...grounds, ...glows, ...cards]],
  [
    "text-muted",
    4.5,
    [
      "bg-frame",
      "bg-panel",
      "bg-raised",
      "bg-row-hover",
      "bg-tab",
      "bg-button-hover",
      ...cards,
    ],
  ],
  // The icons in the strips at the sides.
  ["text-muted", 3, glows],
  [
    "text-danger",
    4.5,
    [
      "bg-frame",
      "bg-panel",
      "bg-raised",
      "bg-tab",
      "bg-row-hover",
      "bg-row-selected",
      "bg-button-hover",
    ],
  ],
  [
    "on-colour",
    4.5,
    [
      "mark-workspace",
      "mark-teal",
      "mark-purple",
      "mark-red",
      "mark-blue",
      "action",
      "action-hover",
      "danger",
      "danger-hover",
    ],
  ],
  ["line-field", 3, ["bg-field", "bg-raised", "bg-panel"]],
  ["accent", 3, grounds],
  ["marker", 3, ["bg-panel", "bg-raised"]],
  ["kind-plan", 3, grounds],
  ["kind-document", 3, grounds],
  ["kind-canvas", 3, grounds],
  ["kind-scratch", 3, grounds],
  ["kind-tracker", 3, grounds],
  // The name of a group on its colour, and the label of a line in its own.
  ["bg-panel", 4.5, ofCanvas],
  ...ofCanvas.map((ink): Pair => [ink, 4.5, ["bg-panel", `${ink}-ground`]]),
  ...["light", "dark"].flatMap((name): Pair[] => {
    const paper = `paper-${name}`;
    const grounds = ["", "-raised", "-hover", "-selected"].map(
      (ground) => paper + ground,
    );
    return [
      [`${paper}-strong`, 4.5, grounds],
      [`${paper}-default`, 4.5, grounds],
      [`${paper}-muted`, 4.5, grounds.slice(0, 3)],
      [`${paper}-field`, 3, grounds.slice(0, 2)],
    ];
  }),
  ["paper-light-danger", 4.5, ["paper-light", "paper-light-raised"]],
  ["paper-light-accent", 3, ["paper-light", "paper-light-selected"]],
  ["paper-light-default", 4.5, ["paper-light-note"]],
  ["accent", 3, ["paper-dark", "paper-dark-selected"]],
  ["text-danger", 4.5, ["paper-dark", "paper-dark-raised"]],
  ["paper-dark-default", 4.5, ["canvas-yellow-ground"]],
  ...ofCode.map((name): Pair => [name, 4.5, ["bg-panel", "code-line"]]),
  // The numbers of the lines stand beside the ground of a change, and not on it.
  ...ofCode
    .filter((name) => name !== "code-gutter")
    .map((name): Pair => [
      name,
      4.5,
      ["diff-added", "diff-modified", "diff-removed"],
    ]),
  ...["added", "modified", "removed", "conflicted", "ignored"].map(
    (name): Pair => [
      `git-${name}`,
      4.5,
      ["bg-panel", "bg-row-hover", "bg-row-selected", "bg-tab"],
    ],
  ),
  ["code-text", 4.5, ["code-selection", "code-match", "code-found"]],
  ...ofTerminal.map((name): Pair => [name, 4.5, ["bg-panel"]]),
])(
  "should give %s at least %d:1 on every ground it is drawn on",
  (ink, least, on) => {
    const failing = on.filter((ground) => contrast(ink, ground) < least);

    expect(failing.map((g) => `${g}: ${contrast(ink, g).toFixed(2)}`)).toEqual(
      [],
    );
  },
);
