import { useRef, useState } from "react";
import { copyText } from "../../../components/clipboard";
import { IconButton } from "../../../components/controls";
import type { CommitRead } from "../../../ipc/types/commit-read";
import { shortHash } from "../../../records/git";
import { exactMoment } from "../../../records/words";
import styles from "./history-panel.module.css";

export function About({
  read: { commit, message },
}: {
  readonly read: CommitRead;
}) {
  const hash = useRef<HTMLElement>(null);
  const [isCopied, setCopied] = useState(false);
  const end = message.indexOf("\n");
  const subject = end < 0 ? message : message.slice(0, end);
  const rest = end < 0 ? "" : message.slice(end).trim();
  return (
    <div
      role="group"
      aria-label="Message"
      tabIndex={0}
      className={styles.about}
    >
      <p className={styles.message}>{subject}</p>
      {rest && <p className={styles.rest}>{rest}</p>}
      <p className={styles.by}>
        {commit.author}
        {commit.authoredAt && `, ${exactMoment(commit.authoredAt)}`}
      </p>
      <p className={styles.by}>
        <code ref={hash}>{shortHash(commit.id)}</code>
        <IconButton
          icon={isCopied ? "check" : "copy"}
          label={isCopied ? "Copied" : "Copy hash"}
          onPress={() => setCopied(copyText(commit.id, hash.current!))}
        />
      </p>
    </div>
  );
}
