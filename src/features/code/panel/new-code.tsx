import { Icon, MenuItem } from "../../../components/controls";
import type { CodePanelProps } from "./code-panel";

/** What can be created in a folder of a codebase, as items of a menu. */
export const newCode = (
  folder: string,
  onCreate: CodePanelProps["onCreate"],
) => (
  <>
    <MenuItem
      icon={<Icon name="document" />}
      name="New file…"
      onAction={() => onCreate({ folder, isFolder: false })}
    />
    <MenuItem
      icon={<Icon name="folder-plus" />}
      name="New folder…"
      onAction={() => onCreate({ folder, isFolder: true })}
    />
  </>
);
