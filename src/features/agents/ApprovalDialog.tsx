import { Dialog } from "../../components/Dialog";
import { errorWords } from "../words";
import styles from "./Access.module.css";
import { useAgents, useDecide } from "./queries";

/** Asks the person about each app that wants to use Strander for the first time, one after another. */
export function ApprovalDialog() {
  const app = useAgents()?.waiting[0];
  return app === undefined ? null : <Approval key={app} app={app} />;
}

function Approval({ app }: { readonly app: string }) {
  const decide = useDecide();
  const say = (isAllowed: boolean) => {
    if (!decide.isPending) decide.mutate({ app, isAllowed });
  };
  return (
    <Dialog
      isAlert
      title={`Let “${app}” use Strander?`}
      action="Allow"
      leave="Don’t allow"
      isPending={decide.isPending}
      problem={decide.error ? errorWords(decide.error) : undefined}
      onSubmit={() => say(true)}
      onClose={() => say(false)}
    >
      <dl className={styles.terms}>
        <div>
          <dt>It sees everything you see</dt>
          <dd>
            All your workspaces and projects, and your Personal items, scratches
            and reminders. What it reads goes to the company behind its AI.
          </dd>
        </div>
        <div>
          <dt>It can create and change</dt>
          <dd>
            Projects and folders, plans, documents, canvases and scratches,
            trackers with their items and sprints, and reminders. Each change is
            in Activity, where you can undo it.
          </dd>
        </div>
        <div>
          <dt>It learns where your code is</dt>
          <dd>
            The folders you linked, and the file and lines you have open. What
            it may do there is up to that app and its own permissions.
          </dd>
        </div>
        <div>
          <dt>It can’t</dt>
          <dd>
            Delete anything but what it created itself, change your workspaces,
            or use your settings, terminal, Git or code files through Strander.
          </dd>
        </div>
      </dl>
      <p className={styles.warning}>
        Strander can’t check that this name is true. Allow it only if you
        connected {app} just now.
      </p>
    </Dialog>
  );
}
