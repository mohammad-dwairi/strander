import { type KeyboardEvent, type ReactNode, useId } from "react";
import {
  Checkbox,
  GridList,
  GridListItem,
  ListLayout,
  Virtualizer,
} from "react-aria-components";
import { Button, IconButton } from "../../components/Button";
import { TextArea } from "../../components/Fields";
import { Icon } from "../../components/Icon";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { GitChange } from "../../ipc/types/GitChange";
import type { GitState } from "../../ipc/types/GitState";
import type { CodeFiles } from "../code/codeFiles";
import { FileIcon } from "../code/FileIcon";
import { foldersTo, nameOf } from "../code/places";
import { changeWords, colourOf } from "./changes";
import { choose, type CommitDraft, emptyDraft, isChosen } from "./drafts";
import styles from "./Git.module.css";
import { GitBar } from "./GitBar";
import { useGitTasks } from "./queries";

const ROW_HEIGHT = 26;

export interface CommitPanelProps {
  readonly codebase: CodebaseOfProject;
  readonly state: GitState;
  readonly files: CodeFiles;
  readonly draft: CommitDraft;
  readonly onDraft: (draft: CommitDraft) => void;
  /** The way of the file whose changes are on screen. */
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
  readonly onHide: () => void;
}

/** What was changed in a codebase since its last commit, and what makes the next one of it. */
export function CommitPanel({
  codebase,
  state,
  files,
  draft,
  onDraft,
  openPath,
  onOpen,
  onHide,
}: CommitPanelProps) {
  const tasks = useGitTasks(codebase, files);
  const { changes, isHalfDone, isCut } = state;
  const known = changes.filter(({ kind }) => kind !== "untracked");
  const unknown = changes.filter(({ kind }) => kind === "untracked");
  const paths = changes
    .filter((change) => isChosen(draft, change))
    .map(({ path }) => path);
  const isCommitting = tasks.current?.do === "commit";
  const canCommit =
    paths.length > 0 &&
    draft.message.trim() !== "" &&
    !isHalfDone &&
    tasks.current === undefined;
  const commit = async (isPushed: boolean) => {
    if (!canCommit) return;
    const { message } = draft;
    if (await tasks.run({ do: "commit", message, paths, isPushed }))
      onDraft(emptyDraft);
  };
  const onMessageKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    void commit(false);
  };

  return (
    <section aria-label="Commit" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Commit</h2>
        <IconButton icon="minus" label="Hide commit" onPress={onHide} />
      </header>
      <GitBar codebase={codebase} state={state} files={files} />
      {isHalfDone && (
        <p className={styles.note}>
          A merge or a rebase is not finished. Finish it in the terminal or in
          your IDE first.
        </p>
      )}
      {changes.length === 0 ? (
        <p className={styles.note}>
          Nothing has changed since the last commit.
        </p>
      ) : (
        <div className={styles.groups}>
          <Group title="Changes" changes={known} {...{ draft, onDraft }}>
            {list("Changes", known)}
          </Group>
          <Group title="New files" changes={unknown} {...{ draft, onDraft }}>
            {list("New files", unknown)}
          </Group>
        </div>
      )}
      {isCut && (
        <p className={styles.note}>
          More than 5,000 files were changed. Not all of them are here.
        </p>
      )}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void commit(false);
        }}
        onKeyDown={onMessageKey}
      >
        <TextArea
          label="Commit message"
          rows={3}
          value={draft.message}
          onChange={(message) => onDraft({ ...draft, message })}
          isReadOnly={isCommitting}
          maxLength={20_000}
        />
        <div className={styles.buttons}>
          <Button kind="primary" type="submit" isDisabled={!canCommit}>
            Commit
          </Button>
          <Button isDisabled={!canCommit} onPress={() => void commit(true)}>
            Commit and push
          </Button>
        </div>
      </form>
    </section>
  );

  function list(label: string, changes: readonly GitChange[]) {
    return (
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <GridList
          aria-label={label}
          className={styles.list}
          onAction={(key) => onOpen(String(key))}
        >
          {changes.map((change) => {
            const { path, kind } = change;
            return (
              <GridListItem
                key={path}
                id={path}
                textValue={path}
                className={styles.row}
                data-open={path === openPath || undefined}
              >
                <Check
                  label={`Commit ${path}`}
                  isSelected={isChosen(draft, change)}
                  onChange={(is) => onDraft(choose(draft, [change], is))}
                />
                <FileIcon name={nameOf(path)} />
                <span className={styles.file} data-change={colourOf(kind)}>
                  {nameOf(path)}
                </span>
                <span className={styles.folder}>{foldersTo(path).at(-1)}</span>
                <span className={styles.kind}>{changeWords[kind]}</span>
              </GridListItem>
            );
          })}
        </GridList>
      </Virtualizer>
    );
  }
}

interface GroupProps {
  readonly title: string;
  readonly changes: readonly GitChange[];
  readonly draft: CommitDraft;
  readonly onDraft: (draft: CommitDraft) => void;
  readonly children: ReactNode;
}

/** Files that belong together, which one box takes into the commit or leaves out. */
function Group({ title, changes, draft, onDraft, children }: GroupProps) {
  const id = useId();
  // Return shows a file, and the space bar says whether it goes into the commit.
  const onKey = (event: KeyboardEvent) => {
    const row = event.target as HTMLElement;
    if (event.key !== " " || row.role !== "row") return;
    const change = changes.find(({ path }) => path === row.dataset.key);
    if (!change) return;
    event.preventDefault();
    event.stopPropagation();
    onDraft(choose(draft, [change], !isChosen(draft, change)));
  };
  if (changes.length === 0) return null;
  const count = changes.filter((change) => isChosen(draft, change)).length;
  return (
    <section aria-labelledby={id} className={styles.group}>
      <div className={styles.heading}>
        <Check
          label={`Commit all: ${title}`}
          isSelected={count === changes.length}
          isIndeterminate={count > 0 && count < changes.length}
          onChange={(is) => onDraft(choose(draft, changes, is))}
        />
        <h3 id={id}>{title}</h3>
        <span className={styles.kind}>{changes.length}</span>
      </div>
      <div
        className={styles.rows}
        onKeyDownCapture={onKey}
        style={{ height: changes.length * ROW_HEIGHT }}
      >
        {children}
      </div>
    </section>
  );
}

function Check({
  label,
  ...props
}: {
  readonly label: string;
  readonly isSelected: boolean;
  readonly isIndeterminate?: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <Checkbox {...props} aria-label={label} className={styles.check}>
      <Icon name={props.isIndeterminate ? "minus" : "check"} />
    </Checkbox>
  );
}
