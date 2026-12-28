import { useEffect } from "react";
import type { CodebaseOfProject } from "../../ipc/types/codebase-of-project";
import type { CodeFiles } from "./code-files";
import { codeTabId } from "./places";
import { AGAIN } from "./queries";
import { useCodeFiles } from "./use-code-files";

/** Opens a file, and follows the disk while the view is there. What is typed is saved when the person leaves it. */
export function useOpenFile(
  files: CodeFiles,
  { workspaceId, projectId, id: codebaseId }: CodebaseOfProject,
  path: string,
  /** Nothing is read of a file that is gone. */
  isThere = true,
) {
  const id = codeTabId({ codebaseId, path });
  useEffect(() => {
    if (!isThere) return;
    void files.open({ workspaceId, projectId, id: codebaseId }, path);
    const again = setInterval(() => void files.check(id), AGAIN);
    const check = () => void files.check(id);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(again);
      window.removeEventListener("focus", check);
      void files.save(id);
    };
  }, [files, workspaceId, projectId, codebaseId, path, id, isThere]);
  return useCodeFiles(files).get(id);
}
