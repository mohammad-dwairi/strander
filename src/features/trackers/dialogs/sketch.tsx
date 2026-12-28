import styles from "./tracker-dialogs.module.css";

export type Bar = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  state?: "doing" | "done",
];

export const Sketch = ({ bars }: { readonly bars: readonly Bar[] }) => (
  <svg aria-hidden viewBox="0 0 190 64" className={styles.sketch}>
    {bars.map(([x, y, width, height, state]) => (
      <rect
        key={`${x} ${y}`}
        {...{ x, y, width, height }}
        rx="2"
        data-meaning={state}
      />
    ))}
  </svg>
);
