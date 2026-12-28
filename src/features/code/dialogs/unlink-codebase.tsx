import { Dialog } from "../../../components/controls";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebasesOfProject } from "../../../ipc/types/codebases-of-project";
import { codebaseName, useUnlinkCodebase } from "../../../records/codebase";
import { errorWords } from "../../../records/words";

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
