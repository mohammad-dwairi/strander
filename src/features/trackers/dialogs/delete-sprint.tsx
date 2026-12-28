import { Dialog } from "../../../components/controls";
import { useSprintTask } from "../../../records/tracker";
import type { SprintDialogProps } from "./dialog-props";
import { wordsOf } from "./words-of";

/** Asks before a sprint that never ran goes. */
export function DeleteSprint({
  at,
  sprint,
  onDone,
  onClose,
}: Omit<SprintDialogProps, "today">) {
  const task = useSprintTask(at);
  return (
    <Dialog
      title={`Delete Sprint ${sprint.number}?`}
      action="Delete sprint"
      kind="danger"
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          { id: sprint.id, do: "delete", revision: sprint.revision },
          { onSuccess: onDone },
        )
      }
      onClose={onClose}
    >
      <p>
        The sprint is deleted. Its items go back to the backlog. This can’t be
        undone.
      </p>
    </Dialog>
  );
}
