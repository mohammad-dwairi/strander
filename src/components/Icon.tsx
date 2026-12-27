/** Each icon's paths, in a square of 16, drawn as lines. */
const paths = {
  home: "M2.5 7.5L8 2.8l5.5 4.7v5.7H9.7V9.5H6.3v3.7H2.5z",
  folder:
    "M2 4.5a1 1 0 0 1 1-1h3.2l1.5 1.7H13a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z",
  "folder-plus":
    "M8.5 12.5H3a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3.2l1.5 1.7H13a1 1 0 0 1 1 1V8M11.8 10v4M9.8 12h4",
  move: "M7 12.5H3a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3.2l1.5 1.7H13a1 1 0 0 1 1 1V8M9 12h5M12 10l2 2-2 2",
  target:
    "M8 3.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4",
  expand: "M4.5 6L8 2.5 11.5 6M4.5 10L8 13.5 11.5 10",
  collapse: "M4.5 2.5L8 6l3.5-3.5M4.5 13.5L8 10l3.5 3.5",
  sort: "M4.5 3v10M2.5 11l2 2 2-2M8.5 4h5M8.5 8h4M8.5 12h2.5",
  gear: "M6.9 2h2.2l.4 1.6 1.2.7 1.6-.5 1.1 1.9-1.2 1.1v1.4l1.2 1.1-1.1 1.9-1.6-.5-1.2.7-.4 1.6H6.9l-.4-1.6-1.2-.7-1.6.5-1.1-1.9 1.2-1.1V6.8L2.6 5.7l1.1-1.9 1.6.5 1.2-.7zM10 7.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  clock: "M8 2.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M8 5v3l2 1.5",
  plus: "M8 3v10M3 8h10",
  minus: "M3.5 8h9",
  check: "M3.5 8.5l3 3 6-7",
  close: "M4 4l8 8M12 4l-8 8",
  pencil: "M10.5 3l2.5 2.5-7.5 7.5H3v-2.5z",
  trash: "M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9",
  "chevron-down": "M4.5 6.5L8 10l3.5-3.5",
  "chevron-right": "M6.5 4.5L10 8l-3.5 3.5",
  "chevron-left": "M9.5 4.5L6 8l3.5 3.5",
  plan: "M3 3.5h10M3 8h10M3 12.5h6",
  document: "M3.5 2.5h9V10L9 13.5H3.5zM12.5 10H9v3.5",
  canvas: "M2.5 3h5v4h-5zM8.5 9h5v4h-5zM5 7v4h3.5",
  scratch:
    "M2.5 10.8c1.4-4.4 3-6.8 4.1-6.2 1.3.7-2.2 6.3-.8 6.8 1.3.4 2.6-4 3.8-3.6 1 .3-.7 3.2.3 3.5.8.3 1.7-1 3.6-1.4",
  switch: "M10.5 2.5L13 5l-2.5 2.5M13 5H3.5M5.5 8.5L3 11l2.5 2.5M3 11h9.5",
  more: "M2.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M7.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M12.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0",
  link: "M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.3-2.3a2.6 2.6 0 0 0-3.7-3.7l-.8.8M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.2 9.1a2.6 2.6 0 0 0 3.7 3.7l.8-.8",
  text: "M3.5 4.5v-1h9v1M8 3.5v9M6.5 12.5h3",
  heading: "M3.5 3v10M12.5 3v10M3.5 8h9",
  "small-heading": "M4.5 5v6M11.5 5v6M4.5 8h7",
  bullets: "M6 4.5h7.5M6 8h7.5M6 11.5h7.5M2.8 4.5h.1M2.8 8h.1M2.8 11.5h.1",
  numbers:
    "M7 4.5h6.5M7 8h6.5M7 11.5h6.5M2.5 3.5l1-.5v3.2M2.4 9.6c.2-.9 1.8-.9 1.8.1 0 .8-1.8 1.5-1.8 2.6h1.9",
  task: "M4 2.5h8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5zM5.3 8.2l1.9 1.9 3.5-4",
  quote: "M3 3.5v9M6.5 5h7M6.5 8h7M6.5 11h4.5",
  code: "M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5",
  bold: "M4.8 3h3.6a2.4 2.4 0 0 1 0 4.8H4.8zM4.8 7.8h4.3a2.6 2.6 0 0 1 0 5.2H4.8z",
  italic: "M6.8 3h5M4.2 13h5M9.5 3l-3 10",
  strike:
    "M2.5 8h11M11 5c-.3-1.3-1.4-2-3-2-1.8 0-3 .9-3 2.3 0 .6.2 1.1.6 1.5M5 11c.3 1.3 1.4 2 3 2 1.8 0 3-.9 3-2.3 0-.3 0-.5-.1-.7",
  grip: "M6 4h.1M10 4h.1M6 8h.1M10 8h.1M6 12h.1M10 12h.1",
  up: "M8 13V3.5M4 7.5l4-4 4 4",
  down: "M8 3v9.5M4 8.5l4 4 4-4",
  copy: "M6 6h7v7H6zM10 6V3H3v7h3",
  terminal:
    "M3 3h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4.8 6l2 2-2 2M8.5 10h2.7",
  card: "M4 2.5h5.5L13 6v6.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM9.5 2.5V6H13",
  open: "M6 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V10M9 2.5h4.5V7M13.5 2.5L7.5 8.5",
  palette:
    "M8 2.5a5.5 5.5 0 1 0 0 11c.9 0 1.3-.7 1.1-1.4-.3-1 .3-1.8 1.3-1.8h1.4c1 0 1.7-.8 1.7-1.9 0-3.3-2.4-5.9-5.5-5.9M5.2 8.2h.1M6.4 5.4h.1M9.6 5.4h.1",
  fit: "M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10",
  undo: "M5.5 2.5l-3 3 3 3M2.5 5.5h7a3.75 3.75 0 0 1 0 7.5h-3",
  redo: "M10.5 2.5l3 3-3 3M13.5 5.5h-7a3.75 3.75 0 0 0 0 7.5h3",
  reset: "M13.2 8a5.2 5.2 0 1 1-1.5-3.7L13.5 6M13.5 2.8V6h-3.2",
  arrow: "M2.5 8h11M9.5 4l4 4-4 4",
  align: "M2.5 2.5v11M5 4.5h8.5V7H5zM5 9.5h5V12H5z",
  group:
    "M3.5 2.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM5 5h3v2.5H5zM8 8.5h3V11H8z",
  warning: "M8 2.5l6 11H2zM8 6.5v3M8 11.5v.1",
} as const;

export type IconName = keyof typeof paths;

/** A drawing that repeats the words beside it, so assistive technology is not told of it. */
export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
