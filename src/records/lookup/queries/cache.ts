import { call } from "../../../ipc/commands";
import type { RecordOfWorkspace } from "../../../ipc/types/record-of-workspace";
import { recentKey } from "../../saving";

export const lookUp = ({ workspaceId, id }: RecordOfWorkspace) => ({
  // Read again whenever something is saved: it can have another name then, or be gone.
  queryKey: [...recentKey(workspaceId), "looked-up", id],
  queryFn: () => call("look_up_record", { workspaceId, id }),
});
