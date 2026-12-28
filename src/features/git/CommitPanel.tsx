import { type KeyboardEvent, type ReactNode, useState } from "react";
import {
  Button as AriaButton,
  Checkbox,
  type Key,
  ListLayout,
  Tree,
  TreeItem,
  TreeItemContent,
  Virtualizer,
} from "react-aria-components";
import { Button, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { TextArea } from "../../components/Fields";
import { Icon } from "../../components/Icon";
import { actionIn } from "../../components/keymap/keymap";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { GitChange } from "../../ipc/types/GitChange";
import type { GitState } from "../../ipc/types/GitState";
import type { CodeFiles } from "../code/codeFiles";
import { FileIcon } from "../code/FileIcon";
import { foldersTo, nameOf } from "../code/places";
import { changeWords, colourOf } from "./changes";
import { choose, type CommitDraft, emptyDraft, isChosen } from "./drafts";
import styles from "./Git.module.css";
import { GitBar, type PullRequestOffer } from "./GitBar";
import { useGitState, useGitTasks } from "./queries";
import { Rollback } from "./Rollback";

const ROW_HEIGHT = 24;

/** The groups of changed files, in their order. No way of a file is like the id of one, because none ends with a slash. */
const groups = [
  { id: "conflicts/", title: "Merge Conflicts", of: ["conflicted"] },
  { id: "changes/", title: "Changes", of: ["added", "modified", "removed"] },
  { id: "unversioned/", title: "Unversioned Files", of: ["untracked"] },
];

export interface CommitPanelProps {
  readonly codebase: CodebaseOfProject;
  readonly state: GitState;
  readonly files: CodeFiles;
  readonly draft: CommitDraft;
  readonly onDraft: (draft: CommitDraft) => void;
  /** The way of the file whose changes are on screen. */
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
  readonly pulls?: PullRequestOffer;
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
  pulls,
  onHide,
}: CommitPanelProps) {
  // It asks again and again, also when nothing else on screen does.
  useGitState(codebase);
  const tasks = useGitTasks(codebase, files);
  const { changes, isHalfDone, isCut } = state;
  const shown = groups
    .map((group) => ({
      ...group,
      changes: changes.filter(({ kind }) => group.of.includes(kind)),
    }))
    .filter(({ changes }) => changes.length > 0);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  /** What is about to be rolled back. */
  const [asked, setAsked] = useState<readonly GitChange[]>();
  /** The files that a row stands for: itself, or all of a group. */
  const filesOf = (key: string) =>
    shown.find(({ id }) => id === key)?.changes ??
    changes.filter(({ path }) => path === key);
  const chosenRows = new Set([...selected].flatMap(filesOf));
  const toRollBack = [...chosenRows].filter(
    ({ kind }) => kind !== "untracked" && kind !== "conflicted",
  );
  const toShow = chosenRows.size === 1 ? [...chosenRows][0] : undefined;

  const paths = changes
    .filter((change) => isChosen(draft, change))
    .map(({ path }) => path);
  const isBusy = tasks.current !== undefined;
  const isCommitting = tasks.current?.do === "commit";
  const canRollBack = toRollBack.length > 0 && !isBusy && !isHalfDone;
  const canCommit =
    paths.length > 0 && draft.message.trim() !== "" && !isHalfDone && !isBusy;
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
  const select = (keys: Iterable<Key>) => {
    const next = new Set([...keys].map(String));
    setSelected(next);
    // While changes are on screen, they are those of the file that is selected.
    const [key] = next;
    if (
      openPath !== undefined &&
      next.size === 1 &&
      filesOf(key)[0]?.path === key
    )
      onOpen(key);
  };
  const onListKey = (event: KeyboardEvent) => {
    const action = actionIn("changes", event);
    const row = event.target as HTMLElement;
    if (action === "showDiff") {
      if (toShow) onOpen(toShow.path);
    } else if (action === "rollback") {
      if (canRollBack) setAsked(toRollBack);
    } else if (event.key === " " && row.role === "row") {
      // The space bar says whether files go into the commit: those of the row, or of all that are selected with it.
      const key = row.dataset.key ?? "";
      const rows = selected.has(key) ? [...chosenRows] : filesOf(key);
      if (rows.length > 0)
        onDraft(
          choose(draft, rows, !rows.every((change) => isChosen(draft, change))),
        );
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <section aria-label="Commit" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Commit</h2>
        <IconButton icon="minus" label="Hide commit" onPress={onHide} />
      </header>
      <GitBar codebase={codebase} state={state} files={files} pulls={pulls} />
      <div className={styles.tools}>
        <IconButton
          icon="fetch"
          label="Refresh"
          onPress={() => void tasks.refresh()}
        />
        <IconButton
          icon="rollback"
          label="Rollback…"
          keysOf="rollback"
          isDisabled={!canRollBack}
          onPress={() => setAsked(toRollBack)}
        />
        <IconButton
          icon="diff"
          label="Show diff"
          keysOf="showDiff"
          isDisabled={!toShow}
          onPress={() => toShow && onOpen(toShow.path)}
        />
        <span className={styles.line} />
        <IconButton
          icon="expand"
          label="Expand all"
          onPress={() => setClosed(new Set())}
        />
        <IconButton
          icon="collapse"
          label="Collapse all"
          onPress={() => setClosed(new Set(groups.map(({ id }) => id)))}
        />
      </div>
      {isHalfDone && (
        <p className={styles.note}>
          A merge or a rebase is in progress. Finish or abort it in the terminal
          or in your IDE first.
        </p>
      )}
      {changes.length === 0 ? (
        <p className={styles.note}>No uncommitted changes.</p>
      ) : (
        <div
          className={styles.rows}
          data-keys="changes"
          onKeyDownCapture={onListKey}
        >
          <Virtualizer
            layout={ListLayout}
            layoutOptions={{ rowSize: ROW_HEIGHT }}
          >
            <Tree
              aria-label="Changed files"
              className={styles.list}
              selectionMode="multiple"
              selectionBehavior="replace"
              selectedKeys={selected}
              onSelectionChange={(keys) =>
                select(keys === "all" ? changes.map(({ path }) => path) : keys)
              }
              expandedKeys={shown
                .map(({ id }) => id)
                .filter((id) => !closed.has(id))}
              onExpandedChange={(keys) =>
                setClosed(
                  new Set(
                    groups.map(({ id }) => id).filter((id) => !keys.has(id)),
                  ),
                )
              }
              onAction={(key) => {
                const id = String(key);
                if (filesOf(id)[0]?.path === id) onOpen(id);
              }}
            >
              {shown.map(drawGroup)}
            </Tree>
          </Virtualizer>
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
        <Buttons>
          <Button isDisabled={!canCommit} onPress={() => void commit(true)}>
            Commit and push
          </Button>
          <Button kind="primary" type="submit" isDisabled={!canCommit}>
            Commit
          </Button>
        </Buttons>
      </form>
      {asked && (
        <Rollback
          changes={asked}
          tasks={tasks}
          onClose={() => setAsked(undefined)}
        />
      )}
    </section>
  );

  function drawGroup({ id, title, changes }: (typeof shown)[number]) {
    const count = changes.filter((change) => isChosen(draft, change)).length;
    const isOpen = !closed.has(id);
    return (
      <TreeItem
        key={id}
        id={id}
        textValue={title}
        hasChildItems
        className={styles.row}
      >
        <TreeItemContent>
          <AriaButton slot="chevron" className={styles.chevron}>
            <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
          </AriaButton>
          {id !== "conflicts/" && (
            <Check
              label={`Commit all: ${title}`}
              isSelected={count === changes.length}
              isIndeterminate={count > 0 && count < changes.length}
              onChange={(is) => onDraft(choose(draft, changes, is))}
            />
          )}
          <span className={styles.group}>{title}</span>
          <span className={styles.folder}>
            {changes.length === 1 ? "1 file" : `${changes.length} files`}
          </span>
        </TreeItemContent>
        {changes.map(drawFile)}
      </TreeItem>
    );
  }

  function drawFile(change: GitChange): ReactNode {
    const { path, kind } = change;
    return (
      <TreeItem key={path} id={path} textValue={path} className={styles.row}>
        <TreeItemContent>
          <span className={styles.chevron} />
          {kind !== "conflicted" && (
            <Check
              label={`Commit ${path}`}
              isSelected={isChosen(draft, change)}
              onChange={(is) => onDraft(choose(draft, [change], is))}
            />
          )}
          <FileIcon name={nameOf(path)} />
          <span className={styles.file} data-change={colourOf(kind)}>
            {nameOf(path)}
          </span>
          <span className={styles.folder}>{foldersTo(path).at(-1)}</span>
          <span className={styles.kind}>{changeWords[kind]}</span>
        </TreeItemContent>
      </TreeItem>
    );
  }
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
