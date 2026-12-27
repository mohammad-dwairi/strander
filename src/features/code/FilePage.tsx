import { useEffect } from "react";
import { Banner } from "../../components/Banner";
import { CodeView } from "../../components/code/CodeView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { errorWords } from "../words";
import { useCommitted, useGitState } from "../git/queries";
import { type CodeFiles, type OpenFile, useCodeFiles } from "./codeFiles";
import styles from "./FilePage.module.css";
import { codeTabId, nameOf } from "./places";
import { AGAIN } from "./queries";

export interface FilePageProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  readonly files: CodeFiles;
}

/** A file of a codebase, which is read and written in the same place. While it is on screen it follows the disk. */
export function FilePage({ codebase, path, files }: FilePageProps) {
  const { workspaceId, projectId, id: codebaseId } = codebase;
  const id = codeTabId({ codebaseId, path });
  const file = useCodeFiles(files).get(id);
  useEffect(() => {
    void files.open({ workspaceId, projectId, id: codebaseId }, path);
    const again = setInterval(() => void files.check(id), AGAIN);
    const check = () => void files.check(id);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(again);
      window.removeEventListener("focus", check);
      void files.save(id);
    };
  }, [files, workspaceId, projectId, codebaseId, path, id]);

  const git = useGitState(codebase);
  // A new file has no line that was there before, so none is marked.
  const { data: before } = useCommitted(codebase, path, git.data?.head);
  const editor = file?.editor;
  useEffect(() => editor?.compare(before ?? undefined), [editor, before]);

  return (
    <article aria-label={nameOf(path)} className={styles.page}>
      {file?.error && (
        <div className={styles.note}>
          {file.error.code === "code.changed" ? (
            <Banner
              actions={[
                {
                  name: "Keep mine",
                  onPress: () => void files.keepMine(id),
                },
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
      )}
      {file?.editor && !file.canWrite && (
        <p className={styles.locked}>
          You can read this file here and not change it: it is locked, or its
          lines do not all end the same way.
        </p>
      )}
      {file?.editor && <CodeView editor={file.editor} />}
    </article>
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
