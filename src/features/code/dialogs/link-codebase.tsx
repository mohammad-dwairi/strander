import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../../components/controls";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebasesOfProject } from "../../../ipc/types/codebases-of-project";
import { useLinkCodebase } from "../../../records/codebase";
import { errorWords } from "../../../records/words";

export interface LinkCodebaseProps {
  readonly place: CodebasesOfProject;
  readonly onLinked: (codebase: Codebase) => void;
  readonly onClose: () => void;
}

/** Says what a link allows, and then lets the person choose the folder in the dialog of the system. */
export function LinkCodebase({ place, onLinked, onClose }: LinkCodebaseProps) {
  const [id] = useState(() => newId());
  const link = useLinkCodebase();
  return (
    <Dialog
      title="Link a codebase"
      action="Choose folder…"
      isPending={link.isPending}
      problem={link.error ? errorWords(link.error) : undefined}
      onSubmit={() =>
        link.mutate(
          { ...place, id },
          {
            // Whoever leaves the dialog of the system has changed their mind.
            onSuccess: (linked) => (linked ? onLinked(linked) : onClose()),
          },
        )
      }
      onClose={onClose}
    >
      <p>
        Choose the folder of your code. Strander can read and change the files
        in it, and nothing beside it. If the folder has Git, Strander runs Git
        there too.
      </p>
      <p>
        A folder can hold settings that start programs, so link only one that
        you trust.
      </p>
    </Dialog>
  );
}
