import { useLayoutEffect, useRef } from "react";
import type { Screen } from "./screen";
import styles from "./terminal-screen.module.css";

/** Shows the screen of a terminal, which goes on when it is not shown. */
export function TerminalScreen({ screen }: { readonly screen: Screen }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => screen.mount(host.current!), [screen]);
  return <div ref={host} className={styles.screen} />;
}
