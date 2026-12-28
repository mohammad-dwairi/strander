import { Dialog } from "../../components/Dialog";
import type { WaitingApp } from "../../ipc/types/WaitingApp";
import { errorWords } from "../words";
import styles from "./Access.module.css";
import { useAgents, useDecide } from "./queries";

/** What apps can do since an approval covers it, by the number that the core counts, `COVERS`. An approval before has not said it. */
const added: Readonly<Record<number, string>> = {
  2: "Create and change projects, folders, canvases, trackers, sprints and reminders. Move and sort what is there, take links away, reword its comments and criteria, and undo its own changes.",
  3: "Read the pull request you have open, and draft comments for your review of it. Only you can send them.",
  4: "Post announcements on your home pages, and change what is announced there.",
  5: "Pin things to your home pages, and unpin them.",
  6: "Link items of a tracker to pull requests in the repositories you turned on, which Strander then asks GitHub about.",
  7: "Create pages of HTML and change them. A page can’t reach the internet, your files or anything else in Strander.",
  8: "Put code into pages of HTML. It runs only when you press Run, and can’t reach the internet, your files or anything else in Strander.",
};

/**
 * Asks the person about each app that wants to use Strander for the first time, one after another, and about one that they
 * allowed when it can do more since.
 */
export function ApprovalDialog() {
  const app = useAgents()?.waiting[0];
  return app === undefined ? null : <Approval key={app.name} {...app} />;
}

function Approval({ name: app, covered }: WaitingApp) {
  const decide = useDecide();
  const say = (isAllowed: boolean) => {
    if (!decide.isPending) decide.mutate({ app, isAllowed });
  };
  return (
    <Dialog
      isAlert
      title={
        covered === null
          ? `Let “${app}” use Strander?`
          : `Let “${app}” do more in Strander?`
      }
      action="Allow"
      leave="Don’t allow"
      isPending={decide.isPending}
      problem={decide.error ? errorWords(decide.error) : undefined}
      onSubmit={() => say(true)}
      onClose={() => say(false)}
    >
      {covered !== null && (
        <p>
          You allowed {app} before. Strander was updated since, and apps can do
          more in it now. If you don’t allow it, {app} can’t use Strander at
          all.
        </p>
      )}
      <dl className={styles.terms}>
        {covered !== null && (
          <div>
            <dt>New since you allowed it</dt>
            {Object.entries(added)
              .filter(([since]) => Number(since) > covered)
              .map(([since, words]) => (
                <dd key={since}>{words}</dd>
              ))}
          </div>
        )}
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
            trackers with their items and sprints, reminders, announcements,
            links to pull requests, pins, and comments in your reviews of pull
            requests. Each change is in Activity, where you can undo it.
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
            Delete anything but what it created itself, send a review, change
            your workspaces, or use your settings, terminal, Git or code files
            through Strander.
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
