import { Icon, MenuItem } from "../../../components/controls";
import { type CodeFiles, useCodeFiles } from "../../../records/codebase";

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
