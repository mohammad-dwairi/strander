import { useRef, useState } from "react";
import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { copyText } from "../../components/copyText";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommitRead } from "../../ipc/types/CommitRead";
import type { GitChange } from "../../ipc/types/GitChange";
import { exactMoment } from "../words";
import { ChangedFile } from "./ChangedFile";
import { GitError } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import { shortHash } from "./history";
import { useCommit } from "./queries";

const ROW_HEIGHT = 24;

export interface CommitDetailsProps {
  readonly codebase: CodebaseOfProject;
  /** The hash of the chosen commit, or nothing before there is one. */
  readonly commit?: string;
  /** Shows what the commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void;
}

/** The files that a commit changed, and what it says. */
export function CommitDetails({
  codebase,
  commit,
  onOpen,
}: CommitDetailsProps) {
  const { data, error } = useCommit(codebase, commit);
  return (
    <section aria-label="Commit details" className={styles.details}>
      {!commit && (
        <p className={styles.note}>Select a commit to see what it changed.</p>
      )}
      {error && (
        <div className={styles.problem}>
          <GitError error={error} />
        </div>
      )}
      {data && (
        <>
          <Files read={data} onOpen={(path) => onOpen(data.commit.id, path)} />
          <About key={data.commit.id} read={data} />
        </>
      )}
    </section>
  );
}

function Files({
  read: { changes, isCut, commit },
  onOpen,
}: {
  readonly read: CommitRead;
  readonly onOpen: (path: string) => void;
}) {
  const count = changes.length;
  return (
    <>
      <h3 className={styles.count}>
        {isCut
          ? `The first ${count} files changed`
          : `${count} ${count === 1 ? "file" : "files"} changed`}
      </h3>
      {commit.parents.length > 1 && (
        <p className={styles.merge}>
          Merge commit, compared with its first parent.
        </p>
      )}
      <div className={styles.files}>
        <Virtualizer
          layout={ListLayout}
          layoutOptions={{ rowSize: ROW_HEIGHT }}
        >
          <ListBox
            aria-label="Files of the commit"
            items={changes.map((change) => ({ ...change, id: change.path }))}
            className={styles.list}
            onAction={(path) => onOpen(String(path))}
          >
            {(change: GitChange) => <ChangedFile change={change} />}
          </ListBox>
        </Virtualizer>
      </div>
    </>
  );
}

function About({ read: { commit, message } }: { readonly read: CommitRead }) {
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
