import { Icon } from "../../components/Icon";
import { PickDialog } from "../../components/PickDialog";
import type { Folder } from "../../ipc/types/Folder";
import { canMoveTo, type Movable, pathWords } from "./tree";

const TOP = "top";

export interface MoveToProps {
  readonly what: Movable;
  readonly folders: readonly Folder[];
  readonly onMove: (to: string | null) => void;
  readonly onClose: () => void;
}

/** Finds the folder that something goes into by its name. It does what a drag does, however far the folder is. */
export function MoveTo({ what, folders, onMove, onClose }: MoveToProps) {
  const rows = folders
    .filter(({ id }) => canMoveTo(folders, what, id))
    .map(({ id }) => ({
      id,
      name: pathWords(folders, id),
      icon: <Icon name="folder" />,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const top = { id: TOP, name: "Top level", icon: <Icon name="home" /> };
  return (
    <PickDialog
      title={`Move “${what.name}” to`}
      find="Find a folder"
      rows={what.from === null ? rows : [top, ...rows]}
      noMatch="No other folder has that name."
      onPick={(id) => {
        onMove(id === TOP ? null : id);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
