import { Dialog } from "../../components/Dialog";
import type { Project } from "../../ipc/types/Project";

export interface OtherProjectProps {
  /** The project that the person would go to. */
  readonly project: Project;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}

/** Asks before something that was pressed, such as a link in a document, leads to another project. */
export function OtherProject({ project, onOpen, onClose }: OtherProjectProps) {
  return (
    <Dialog
      title="Go to another project?"
      action="Open project"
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
