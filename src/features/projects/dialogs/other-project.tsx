import { Dialog } from "../../../components/controls";
import type { Project } from "../../../ipc/types/project";

export interface OtherProjectProps {
  /** The project that the person would go to. */
  readonly project: Project;
  readonly onOpen: () => void;
  /** Opens it in another window, and leaves this one as it is. */
  readonly onOpenWindow: () => void;
  readonly onClose: () => void;
}

/** Asks before something that was pressed, such as a link in a document, leads to another project. */
export function OtherProject({
  project,
  onOpen,
  onOpenWindow,
  onClose,
}: OtherProjectProps) {
  return (
    <Dialog
      title="Go to another project?"
      action="Open project"
      other={{ words: "Open in new window", onPress: onOpenWindow }}
      onSubmit={onOpen}
      onClose={onClose}
    >
      <p>
        This leads to the project “{project.details.name}”. What you have open
        here stays open.
      </p>
    </Dialog>
  );
}
