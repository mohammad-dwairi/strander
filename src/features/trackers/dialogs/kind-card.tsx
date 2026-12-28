import type { ReactNode } from "react";
import { Radio, type RadioProps } from "react-aria-components";
import styles from "./tracker-dialogs.module.css";

export function KindCard({
  name,
  about,
  children,
  ...props
}: Pick<RadioProps, "value"> & {
  readonly name: string;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <Radio {...props} className={styles.kind}>
      {children}
      <span className={styles.kindName}>{name}</span>
      <span>{about}</span>
    </Radio>
  );
}
