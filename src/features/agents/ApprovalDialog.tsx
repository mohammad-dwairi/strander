import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import type { WaitingApp } from "../../ipc/types/WaitingApp";
import { errorWords } from "../words";
import { useWorkspaces } from "../workspaces/queries";
import styles from "./Access.module.css";
import { PersonalSwitch } from "./PersonalSwitch";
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

const list = new Intl.ListFormat("en-GB");
/** How many workspaces are named. */
const NAMED = 3;

/** "Acme and Family, with everything in them." */
function othersWords(names: readonly string[]) {
  if (names.length === 0)
    return "You have none yet. The ones that you create later are included.";
  const more = names.length - NAMED;
  const shown = more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names;
  return `${list.format(shown)}, with everything in ${names.length > 1 ? "them" : "it"}.`;
}

function Approval({ name: app, covered, usedPersonal }: WaitingApp) {
  const decide = useDecide();
  const [usesPersonal, setUsesPersonal] = useState(usedPersonal);
  const others = (useWorkspaces().data ?? [])
    .filter(({ isPersonal }) => !isPersonal)
    .map(({ name }) => name);
  const say = (isAllowed: boolean) => {
    if (!decide.isPending) decide.mutate({ app, isAllowed, usesPersonal });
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
      <ul className={styles.choices}>
        <li className={styles.choice}>
          <span className={styles.about}>
            <span className={styles.strong}>Your other workspaces</span>
            <span className={styles.muted}>{othersWords(others)}</span>
          </span>
          <span className={styles.muted}>Always</span>
        </li>
        <li className={styles.choice}>
          <span className={styles.about}>
            <span className={styles.strong}>Personal</span>
            <span className={styles.muted}>
              Your own projects, documents, scratches and reminders. You can
              change this later.
            </span>
          </span>
          <PersonalSwitch
            label={`${app} can use Personal`}
            isOn={usesPersonal}
            isDisabled={decide.isPending}
            onChange={setUsesPersonal}
          />
        </li>
      </ul>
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
          <dt>It can read and change what is there</dt>
          <dd>
            Projects and folders, plans, documents, canvases, pages, trackers
            with their items and sprints, announcements, links to pull requests,
            pins, and comments in your reviews of pull requests. Each change is
            in Activity, where you can undo it. What it reads goes to the
            company behind its AI.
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
