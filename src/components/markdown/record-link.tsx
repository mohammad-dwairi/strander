import { type ReactNode, use, useEffect } from "react";
import { LiveContext, noteOfRecord } from "../links";
import styles from "./markdown.module.css";

/** The words of a link to a record, which open it where the text may do so and the record is there. */
export function RecordLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const live = use(LiveContext);
  const ask = live?.ask;
  useEffect(() => ask?.([href]), [ask, href]);
  const state = live?.names.get(href);
  const words = typeof children === "string" ? children : "";
  return (
    <>
      {live && state ? (
        <button
          type="button"
          title={`Open ${state}`}
          className={styles.file}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={() => live.open(href)}
        >
          {children}
        </button>
      ) : (
        children
      )}
      <span className={styles.address}>{noteOfRecord(words, state)}</span>
    </>
  );
}
