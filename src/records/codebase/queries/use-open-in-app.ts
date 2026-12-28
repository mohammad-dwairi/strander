import { useMutation } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CommandError } from "../../../ipc/types/command-error";
import type { CodeFiles } from "../code-files";

/** Opens a file in another app, at the line of the cursor, once the disk has what is typed. */
export function useOpenInApp(files: CodeFiles) {
  return useMutation<
    null,
    CommandError,
    { readonly id: string; readonly app: string }
  >({
    mutationFn: async ({ id, app }) => {
      await files.save(id);
      const { codebase, path, editor } = files.all().get(id)!;
      const line = editor?.line() ?? 1;
      return call("open_code_file", { codebase, path, line, app });
    },
  });
}
