import { Icon, LargeIcon } from "../../components/Icon";
import type { Workspace } from "../../ipc/types/Workspace";
import { Mark } from "../Mark";

export interface WorkspaceMarkProps {
  readonly workspace: Workspace;
  readonly size: "small" | "medium";
}

/** What stands for a workspace: a person for Personal, and the initials of any other. */
export function WorkspaceMark({
  workspace: { name, isPersonal },
  size,
}: WorkspaceMarkProps) {
  if (!isPersonal) return <Mark name={name} size={size} />;
  return size === "small" ? (
    <Icon name="person" />
  ) : (
    <LargeIcon name="person" />
  );
}
