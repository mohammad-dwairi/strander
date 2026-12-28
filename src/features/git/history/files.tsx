import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import type { CommitRead } from "../../../ipc/types/commit-read";
import type { GitChange } from "../../../ipc/types/git-change";
import { ChangedFile } from "../changed-file";
import styles from "./history-panel.module.css";

const ROW_HEIGHT = 24;

export function Files({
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
