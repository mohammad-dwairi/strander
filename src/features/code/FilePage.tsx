import { useEffect, useMemo, useState } from "react";
import { Banner } from "../../components/Banner";
import type { Blamed, BlamedLine } from "../../components/code/blame";
import { ChangePopover } from "../../components/code/ChangePopover";
import type {
  CodeMenu,
  Point,
  ShownChange,
} from "../../components/code/codeEditor";
import { CodeView } from "../../components/code/CodeView";
import { afterClosing } from "../../components/code/codeMenu";
import { copyLink } from "../../components/copyLink";
import { fileAddress, withLines } from "../../components/markdown/fileLinks";
import { TextItems } from "../../components/code/TextItems";
import { Icon } from "../../components/Icon";
import { ContextMenu, MenuItem, MenuLine } from "../../components/Menu";
import type { Blame } from "../../ipc/types/Blame";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { shortHash } from "../git/history";
import { useBlame, useCommitted, useGitState } from "../git/queries";
import { errorWords, exactMoment, shortDay } from "../words";
import { type CodeFiles, type OpenFile, useCodeFiles } from "./codeFiles";
import { OpenItems } from "./FileMenu";
import styles from "./FilePage.module.css";
import { codebaseName, codeTabId, nameOf } from "./places";
import { useApps, useCodebases } from "./queries";
import { useOpenFile } from "./useOpenFile";

export interface FilePageProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  readonly files: CodeFiles;
  /** Opens what was changed in the file. */
  readonly onShowDiff: () => void;
  /** Shows the commit with that hash. */
  readonly onShowCommit: (commit: string) => void;
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void;
}

/** A file of a codebase, which is read and written in the same place. While it is on screen it follows the disk. */
export function FilePage({
  codebase,
  path,
  files,
  onShowDiff,
  onShowCommit,
  onOpenIn,
}: FilePageProps) {
  const id = codeTabId({ codebaseId: codebase.id, path });
  const file = useOpenFile(files, codebase, path);
  const git = useGitState(codebase);
  const head = git.data?.head;
  // A new file has no line that was there before, so none is marked.
  const { data: before } = useCommitted(codebase, path, head);
  const editor = file?.editor;
  useEffect(() => editor?.compare(before ?? undefined), [editor, before]);

  const hasBlame = file?.hasBlame === true && before != null;
  const blame = useBlame(codebase, path, hasBlame ? head : undefined);
  const blamed = useMemo(
    () => blame.data && blamedLines(blame.data),
    [blame.data],
  );
  useEffect(
    // The room for it is there at once.
    () => editor?.blame(hasBlame ? (blamed ?? []) : undefined),
    [editor, hasBlame, blamed],
  );

  const [shown, setShown] = useState<{ change: ShownChange; at: Point }>();
  const [menu, setMenu] = useState<CodeMenu>();
  const { data: apps = [] } = useApps();
  const { data: codebases = [] } = useCodebases(
    codebase.workspaceId,
    codebase.projectId,
  );
  const of = codebases.find(({ id }) => id === codebase.id);
  const closeMenu = () => setMenu(undefined);
  const { change, text } = menu ?? {};

  return (
    <article aria-label={nameOf(path)} className={styles.page}>
      <FileProblem id={id} files={files} />
      {hasBlame && blame.error && (
        <div className={styles.note}>
          <Banner onRetry={() => void blame.refetch()}>
            {errorWords(blame.error)}
          </Banner>
        </div>
      )}
      {file?.editor && !file.canWrite && (
        <p className={styles.locked}>
          You can read this file here and not change it: it is locked, or its
          lines do not all end the same way.
        </p>
      )}
      {file?.editor && (
        <CodeView
          editor={file.editor}
          beside={{
            onChange: (change, at) => setShown({ change, at }),
            onMenu: setMenu,
            onMoved() {
              setShown(undefined);
              setMenu(undefined);
            },
            onCommit: onShowCommit,
            onBlame: () => files.switchBlame(id),
          }}
        />
      )}
      {shown && (
        <ChangePopover
          name={nameOf(path)}
          {...shown}
          onShowDiff={onShowDiff}
          onClose={() => setShown(undefined)}
        />
      )}
      {menu && (text || before != null) && (
        <ContextMenu
          label={text ? "Code" : "Beside the lines"}
          at={menu.at}
          onClose={closeMenu}
        >
          {text && <TextItems text={text} onClose={closeMenu} />}
          {text && of && (
            <MenuItem
              icon={<Icon name="link" />}
              name={
                text.lines.from === text.lines.to
                  ? "Copy link to this line"
                  : "Copy link to these lines"
              }
              onAction={afterClosing(closeMenu, () =>
                copyLink(
                  nameOf(path),
                  withLines(fileAddress(`${codebaseName(of)}/${path}`), {
                    ...text.lines,
                    // Only what is committed can be compared with later.
                    commit:
                      head && before != null && text.isSameAs(before)
                        ? head
                        : undefined,
                  }),
                ),
              )}
            />
          )}
          {text && before != null && <MenuLine />}
          {change?.rollBack && (
            <MenuItem
              icon={<Icon name="rollback" />}
              name="Rollback"
              keysOf="rollbackLines"
              onAction={change.rollBack}
            />
          )}
          {change && (
            <MenuItem
              icon={<Icon name="diff" />}
              name="Show diff"
              onAction={onShowDiff}
            />
          )}
          {before != null && <BlameItem id={id} files={files} />}
          {text && apps.length > 0 && <MenuLine />}
          {text && <OpenItems onOpenIn={onOpenIn} />}
        </ContextMenu>
      )}
    </article>
  );
}

/** Shows who wrote the lines of an open file, or hides it. */
export function BlameItem({
  id,
  files,
}: {
  readonly id: string;
  readonly files: CodeFiles;
}) {
  const hasBlame = useCodeFiles(files).get(id)?.hasBlame;
  return (
    <MenuItem
      icon={<Icon name="commit" />}
      name={hasBlame ? "Hide blame" : "Show blame"}
      keysOf="blame"
      onAction={() => files.switchBlame(id)}
    />
  );
}

/** The commit of each line, in the words that stand beside it. */
function blamedLines({ commits, parts }: Blame): Blamed {
  const words = commits.map(({ id, author, authoredAt, subject }) => ({
    commit: id,
    author,
    date: authoredAt ? shortDay(authoredAt) : "",
    details: [
      subject,
      `${shortHash(id)}, ${author}${authoredAt ? `, ${exactMoment(authoredAt)}` : ""}`,
    ].join("\n"),
  }));
  const lines: BlamedLine[] = [];
  for (const { commit, from, count } of parts)
    for (let line = from; line < from + count; line++)
      lines[line - 1] = words[commit]!;
  return lines;
}

/** Why an open file could not be read or saved, and what the person can do about it. */
export function FileProblem({
  id,
  files,
}: {
  readonly id: string;
  readonly files: CodeFiles;
}) {
  const file = useCodeFiles(files).get(id);
  if (!file?.error) return null;
  return (
    <div className={styles.note}>
      {file.error.code === "code.changed" ? (
        <Banner
          actions={[
            { name: "Keep mine", onPress: () => void files.keepMine(id) },
            {
              name: "Take the file’s",
              onPress: () => void files.takeTheirs(id),
            },
          ]}
        >
          {errorWords(file.error)}
        </Banner>
      ) : (
        <Banner
          onRetry={() =>
            void (file.isUnsaved ? files.save(id) : files.check(id))
          }
        >
          {errorWords(file.error)}
        </Banner>
      )}
    </div>
  );
}

/** Whether what is typed in a file is saved. Of one that is only read there is nothing to say. */
export function FileState({
  id,
  files,
}: {
  readonly id: string;
  readonly files: CodeFiles;
}) {
  const file = useCodeFiles(files).get(id);
  return (
    <span role="status" className={styles.state}>
      {file && stateWords(file)}
    </span>
  );
}

function stateWords({ isChanged, isUnsaved, isSaving, error }: OpenFile) {
  if (isUnsaved && error) return "Not saved";
  if (isUnsaved || isSaving) return "Saving";
  return isChanged ? "Saved" : "";
}

/** Names the files that could not be saved, also when they are not on screen. */
export function UnsavedFiles({ files }: { readonly files: CodeFiles }) {
  const failed = [...useCodeFiles(files).values()].filter(
    ({ isUnsaved, error }) => isUnsaved && error,
  );
  if (failed.length === 0) return null;
  return (
    <span className={styles.unsaved}>
      Not saved: {failed.map(({ path }) => nameOf(path)).join(", ")}
    </span>
  );
}
