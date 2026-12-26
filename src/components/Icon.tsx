/** Each icon's paths, in a square of 16, drawn as lines. */
const paths = {
  home: "M2.5 7.5L8 2.8l5.5 4.7v5.7H9.7V9.5H6.3v3.7H2.5z",
  folder:
    "M2 4.5a1 1 0 0 1 1-1h3.2l1.5 1.7H13a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z",
  goal: "M3.5 14V2.5h8.5l-2 3 2 3H3.5",
  plus: "M8 3v10M3 8h10",
  minus: "M3.5 8h9",
  close: "M4 4l8 8M12 4l-8 8",
  pencil: "M10.5 3l2.5 2.5-7.5 7.5H3v-2.5z",
  trash: "M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9",
  "chevron-down": "M4.5 6.5L8 10l3.5-3.5",
  "chevron-right": "M6.5 4.5L10 8l-3.5 3.5",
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
