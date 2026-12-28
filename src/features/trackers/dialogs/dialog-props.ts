import type { Sprint } from "../../../ipc/types/sprint";
import type { Tracker } from "../../../ipc/types/tracker";
import type { TrackerAt } from "../../../ipc/types/tracker-at";

export interface TrackerDialogProps {
  readonly at: TrackerAt;
  readonly tracker: Tracker;
  readonly onClose: () => void;
}

export interface SprintDialogProps {
  readonly at: TrackerAt;
  readonly sprint: Sprint;
  readonly today: string;
  readonly onDone: () => void;
  readonly onClose: () => void;
}
