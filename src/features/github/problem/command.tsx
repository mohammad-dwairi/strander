import { useRef, useState } from "react";
import { copyText } from "../../../components/clipboard";
import { IconButton } from "../../../components/controls";
import styles from "../github.module.css";

/** Something to type in the terminal. Strander never types it there itself. */
export function Command({ text }: { readonly text: string }) {
  const shown = useRef<HTMLElement>(null);
  const [isCopied, setCopied] = useState(false);
  return (
    <div className={styles.command}>
      <code ref={shown}>{text}</code>
      <IconButton
        icon={isCopied ? "check" : "copy"}
        label={isCopied ? "Copied" : "Copy command"}
        onPress={() => setCopied(copyText(text, shown.current!))}
      />
    </div>
  );
}
