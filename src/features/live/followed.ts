import type { Live } from "../../components/links";
import { useProgress } from "../../records/lookup";

/** What is drawn again whenever the work goes on that some links lead to. */
export function Followed({
  workspaceId,
  hrefs,
  children,
}: {
  readonly workspaceId: string;
  readonly hrefs: readonly string[];
  readonly children: Parameters<Live["follow"]>[1];
}) {
  return children(useProgress(workspaceId, hrefs));
}
