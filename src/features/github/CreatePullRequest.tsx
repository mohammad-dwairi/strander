import { Label, Radio, RadioGroup } from "react-aria-components";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { TextArea, TextField } from "../../components/Fields";
import { FindMenu } from "../../components/FindMenu";
import { Icon } from "../../components/Icon";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import type { PullRequestStart } from "../../ipc/types/PullRequestStart";
import type { CodeFiles } from "../code/codeFiles";
import { GitProblem } from "../git/GitProblem";
import { useBranches, useGitTasks } from "../git/queries";
import { useLinkPullRequest } from "../trackers/queries";
import {
  TicketField,
  type TicketRef,
  useTicketRows,
} from "../trackers/TicketField";
import { errorWords } from "../words";
import styles from "./GitHub.module.css";
import { GitHubProblem } from "./GitHubProblem";
import {
  useCreatePullRequest,
  useGitHubPlace,
  usePullRequestStart,
} from "./queries";
import { commitWords } from "./words";

/** The longest title and text that GitHub takes, with some room. */
const LONGEST_TITLE = 256;
const LONGEST_TEXT = 60_000;

/** What the person chose or typed for a pull request. What is not here is Strander's proposal. */
export interface PullRequestDraft {
  readonly into?: string;
  readonly title?: string;
  readonly text?: string;
  readonly isDraft?: boolean;
  /** Null when they want none. */
  readonly ticket?: TicketRef | null;
}

export interface CreatePullRequestProps {
  readonly codebase: CodebaseOfProject;
  /** The branch that is checked out. */
  readonly branch: string | null;
  readonly files: CodeFiles;
  readonly draft: PullRequestDraft;
  readonly onDraft: (draft: PullRequestDraft) => void;
  /** Opens a pull request, which ends this. */
  readonly onOpen: (number: number) => void;
  readonly onTerminal: () => void;
  readonly onClose: () => void;
}

/** What a pull request of the checked-out branch says, before it goes to GitHub. */
export function CreatePullRequest({
  codebase,
  branch,
  files,
  draft,
  onDraft,
  onOpen,
  onTerminal,
  onClose,
}: CreatePullRequestProps) {
  const start = usePullRequestStart(codebase, branch, draft.into);
  const tasks = useGitTasks(codebase, files);
  const create = useCreatePullRequest(codebase);
  const { link } = useLinkPullRequest(codebase);
  const is = start.data;
  const said = is?.is === "ready" ? is : undefined;
  const title = draft.title ?? said?.title ?? "";
  const text = draft.text ?? said?.text ?? "";
  const tickets = useTicketRows(codebase, [branch ?? "", title, text]);
  const ticket =
    draft.ticket === undefined ? tickets.named : (draft.ticket ?? undefined);
  const { number: made } = create.data ?? {};
  const change = (change: PullRequestDraft) => onDraft({ ...draft, ...change });

  const submit = async () => {
    if (!said) return;
    const { number } = await create.mutateAsync({
      branch: said.branch,
      into: said.into,
      title: title.trim(),
      text: text.trim(),
      isDraft: draft.isDraft ?? false,
    });
    // It is not proposed again.
    onDraft({});
    if (ticket) await link.mutateAsync({ ...ticket, number });
    onOpen(number);
  };

  if (made !== undefined && link.error)
    return (
      <Dialog
        title={`#${made} is on GitHub`}
        action={`Open #${made}`}
        leave="Close"
        problem={`It could not be linked to the item. ${errorWords(link.error)}`}
        onSubmit={() => onOpen(made)}
        onClose={onClose}
      >
        <p>The pull request was created. You can link it on its page.</p>
      </Dialog>
    );

  const open = is?.is === "open" ? is.number : undefined;
  const action =
    is?.is === "notPushed"
      ? "Push"
      : open !== undefined
        ? `Open #${open}`
        : said && (draft.isDraft ? "Create draft" : "Create pull request");
  const act = () => {
    if (open !== undefined) onOpen(open);
    else if (is?.is === "notPushed")
      void tasks.run({ do: "push" }).then(() => start.refetch());
    // The mutation has the reason of a failure.
    else void submit().catch(() => {});
  };
  return (
    <Dialog
      title="New pull request"
      isWide
      action={start.error ? undefined : action}
      leave={action && !start.error ? "Cancel" : "Close"}
      isPending={
        create.isPending ||
        link.isPending ||
        tasks.current !== undefined ||
        start.isPlaceholderData
      }
      // Once it is there, nothing is left of the doubt.
      problem={
        create.error && open === undefined
          ? errorWords(create.error)
          : undefined
      }
      onSubmit={act}
      onClose={() => {
        if (!create.isPending && !link.isPending) onClose();
      }}
    >
      {start.error ? (
        <GitHubProblem
          error={start.error as CommandError}
          onAgain={() => void start.refetch()}
          onTerminal={() => {
            onClose();
            onTerminal();
          }}
        />
      ) : (
        <p role="status" className={is && styles.start}>
          {is ? <StartWords start={is} /> : "Asking GitHub…"}
        </p>
      )}
      {!start.error &&
        (is?.is === "ready" ||
          is?.is === "intoItself" ||
          is?.is === "nothingNew") && (
          <Into
            codebase={codebase}
            into={is.into}
            onChange={(into) => change({ into })}
          />
        )}
      {is?.is === "notPushed" && <GitProblem tasks={tasks} />}
      {said && !start.error && (
        <>
          <TextField
            label="Title"
            value={title}
            onChange={(title) => change({ title })}
            validate={(title) => (title.trim() ? null : "Write a title.")}
            maxLength={LONGEST_TITLE}
            autoFocus
          />
          <TextArea
            label="Description"
            help="It is Markdown, as in a comment on GitHub."
            value={text}
            onChange={(text) => change({ text })}
            maxLength={LONGEST_TEXT}
            rows={8}
          />
          <TicketField
            tickets={tickets}
            chosen={ticket}
            onChange={(ticket) => change({ ticket })}
          />
          <RadioGroup
            value={draft.isDraft ? "draft" : "ready"}
            onChange={(value) => change({ isDraft: value === "draft" })}
            className={styles.verdicts}
          >
            <Label className={styles.label}>Create it as</Label>
            <Choice
              value="ready"
              name="Ready for review"
              about="GitHub asks the people who review here."
            />
            <Choice
              value="draft"
              name="A draft"
              about="Others see it, and nobody is asked yet."
            />
          </RadioGroup>
          <p className={styles.small}>
            Everybody who can see the repository can read it there.
          </p>
        </>
      )}
    </Dialog>
  );
}

/** What a pull request of the branch would have, or what stands in its way. */
function StartWords({ start }: { readonly start: PullRequestStart }) {
  switch (start.is) {
    case "ready":
      return (
        <>
          {commitWords(start.commits)} of <b>{start.branch}</b>
        </>
      );
    case "noBranch":
      return "A commit is checked out here, and no branch. Check out a branch or create one first.";
    case "elsewhere":
      return (
        <>
          <b>{start.branch}</b> goes to a remote that is not on GitHub.
        </>
      );
    case "notPushed":
      return (
        <>
          <b>{start.branch}</b> has commits that are not on GitHub yet. Push
          them first.
        </>
      );
    case "open":
      return (
        <>
          <b>#{start.number}</b> is open for this branch already. What you push
          is added to it.
        </>
      );
    case "intoItself":
      return (
        <>
          <b>{start.branch}</b> is the branch that others are merged into.
          Create a new branch for your commits, or choose another one to merge
          into.
        </>
      );
    case "nothingNew":
      return (
        <>
          <b>{start.branch}</b> has no commit that <b>{start.into}</b> does not
          have.
        </>
      );
  }
}

/** The branch that a pull request is merged into. */
function Into({
  codebase,
  into,
  onChange,
}: {
  readonly codebase: CodebaseOfProject;
  readonly into: string;
  readonly onChange: (into: string) => void;
}) {
  const { data: place } = useGitHubPlace(codebase);
  const { data: branches = [] } = useBranches(codebase);
  const start = `${place?.remote}/`;
  const names = branches
    .filter(({ name, isRemote }) => isRemote && name.startsWith(start))
    .map(({ name }) => name.slice(start.length));
  return (
    <div className={styles.into}>
      <span className={styles.label}>Merge into</span>
      <FindMenu
        label="Merge into"
        placement="bottom start"
        trigger={
          <Button icon="branch" aria-label={`Merge into ${into}`}>
            {into}
          </Button>
        }
        rows={[...new Set([into, ...names])].map((name) => ({
          id: name,
          name,
          icon: <Icon name="branch" />,
          isCurrent: name === into,
        }))}
        onPick={onChange}
      />
    </div>
  );
}

function Choice({
  value,
  name,
  about,
}: {
  readonly value: string;
  readonly name: string;
  readonly about: string;
}) {
  return (
    <Radio value={value} className={styles.verdict}>
      <span className={styles.dot} />
      <span className={styles.name}>{name}</span>
      <span className={styles.small}>{about}</span>
    </Radio>
  );
}
