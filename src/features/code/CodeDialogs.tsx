import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebasesOfProject } from "../../ipc/types/CodebasesOfProject";
import { errorWords } from "../words";
import { codebaseName } from "./places";
import { useLinkCodebase, useUnlinkCodebase } from "./queries";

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

export interface UnlinkCodebaseProps {
  readonly place: CodebasesOfProject;
  readonly codebase: Codebase;
  readonly onUnlinked: () => void;
  readonly onClose: () => void;
}

/** Asks before a codebase is taken out of its project. */
export function UnlinkCodebase({
  place,
  codebase,
  onUnlinked,
  onClose,
}: UnlinkCodebaseProps) {
  const unlink = useUnlinkCodebase();
  return (
    <Dialog
      title={`Unlink “${codebaseName(codebase)}”?`}
      action="Unlink codebase"
      isPending={unlink.isPending}
      problem={unlink.error ? errorWords(unlink.error) : undefined}
      onSubmit={() =>
        unlink.mutate({ ...place, id: codebase.id }, { onSuccess: onUnlinked })
      }
      onClose={onClose}
    >
      <p>
        This project no longer shows it. The folder and its files stay as they
        are, and you can link it again.
      </p>
      {codebase.pullRequestsOf && (
        <p>
          What you wrote in reviews of its pull requests and did not send is
          deleted, and so are the links from your trackers to them. This can’t
          be undone.
        </p>
      )}
    </Dialog>
  );
}
