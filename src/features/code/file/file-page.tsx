import { useEffect, useMemo, useState } from "react";
import { copyLink } from "../../../components/clipboard";
import {
  afterClosing,
  type Blamed,
  type BlamedLine,
  ChangePopover,
  type CodeMenu,
  CodeView,
  type Point,
  type ShownChange,
  TextItems,
} from "../../../components/code";
import {
  Banner,
  ContextMenu,
  Icon,
  MenuItem,
  MenuLine,
} from "../../../components/controls";
import { fileAddress, withLines } from "../../../components/links";
import type { Blame } from "../../../ipc/types/blame";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import {
  codebaseName,
  type CodeFiles,
  codeTabId,
  nameOf,
  useApps,
  useCodebases,
  useOpenFile,
} from "../../../records/codebase";
import {
  shortHash,
  useBlame,
  useCommitted,
  useGitState,
} from "../../../records/git";
import { errorWords, exactMoment, shortDay } from "../../../records/words";
import { BlameItem } from "./blame-item";
import styles from "./file-page.module.css";
import { FileProblem } from "./file-problem";
import { OpenItems } from "./open-items";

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
