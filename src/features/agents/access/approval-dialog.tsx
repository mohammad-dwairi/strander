import { useAgents } from "../../../records/agent";
import { Approval } from "./approval";

/**
 * Asks the person about each app that wants to use Strander for the first time, one after another, and about one that they
 * allowed when it can do more since.
 */
export function ApprovalDialog() {
  const app = useAgents()?.waiting[0];
  return app === undefined ? null : <Approval key={app.name} {...app} />;
}
