import type { ReactNode } from "react";
import { webAddress } from "../links";
import styles from "./markdown.module.css";

/**
 * The words of a link, and the web address it leads to when they do not say it. The page cannot open an address, so
 * nothing here can be pressed.
 */
export function Address({
  to,
  children,
}: {
  to?: string;
  children: ReactNode;
}) {
  const address = webAddress(to);
  const says =
    typeof children === "string" && [children, `${children}/`].includes(to!);
  return (
    <>
      {children}
      {address && !says && <span className={styles.address}> ({address})</span>}
    </>
  );
}
