/** Each icon's paths, in a square of 16, drawn as lines. */
const paths = {
  home: "M2.5 7.5L8 2.8l5.5 4.7v5.7H9.7V9.5H6.3v3.7H2.5z",
  folder:
    "M2 4.5a1 1 0 0 1 1-1h3.2l1.5 1.7H13a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z",
  plus: "M8 3v10M3 8h10",
  minus: "M3.5 8h9",
  check: "M3.5 8.5l3 3 6-7",
  close: "M4 4l8 8M12 4l-8 8",
  pencil: "M10.5 3l2.5 2.5-7.5 7.5H3v-2.5z",
  trash: "M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9",
  "chevron-down": "M4.5 6.5L8 10l3.5-3.5",
  "chevron-right": "M6.5 4.5L10 8l-3.5 3.5",
  plan: "M3 3.5h10M3 8h10M3 12.5h6",
  note: "M3.5 2.5h9V10L9 13.5H3.5zM12.5 10H9v3.5",
  scratch:
    "M2.5 10.8c1.4-4.4 3-6.8 4.1-6.2 1.3.7-2.2 6.3-.8 6.8 1.3.4 2.6-4 3.8-3.6 1 .3-.7 3.2.3 3.5.8.3 1.7-1 3.6-1.4",
  switch: "M10.5 2.5L13 5l-2.5 2.5M13 5H3.5M5.5 8.5L3 11l2.5 2.5M3 11h9.5",
  more: "M2.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M7.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0M12.5 8a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0",
  link: "M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.3-2.3a2.6 2.6 0 0 0-3.7-3.7l-.8.8M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.2 9.1a2.6 2.6 0 0 0 3.7 3.7l.8-.8",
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
