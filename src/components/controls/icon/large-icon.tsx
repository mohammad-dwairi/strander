import { type LargeIconName, largePaths } from "./icon";

/** The same for the bars around the panels. */
export function LargeIcon({ name }: { readonly name: LargeIconName }) {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={largePaths[name]} />
    </svg>
  );
}
