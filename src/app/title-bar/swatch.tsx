import styles from "./title-bar.module.css";

/** The ground of a theme for code, with four of its colours. */
export function Swatch({ codeTheme }: { readonly codeTheme: string }) {
  return (
    <span aria-hidden data-code={codeTheme} className={styles.swatch}>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
