import { useState } from "react";
import { call } from "../../../ipc/commands";
import { createCodeFiles } from "../code-files";

/** The files that are open in the window, which its views come and go without. */
export function useCreateCodeFiles() {
  const [files] = useState(() =>
    createCodeFiles({
      read: (file) => call("read_code_file", file),
      save: (change) => call("write_code_file", change),
    }),
  );
  return files;
}
