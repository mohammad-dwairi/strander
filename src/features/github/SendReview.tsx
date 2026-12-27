import { useState } from "react";
import { Label, Radio, RadioGroup } from "react-aria-components";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { TextArea } from "../../components/Fields";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import type { Review } from "../../ipc/types/Review";
import type { Verdict } from "../../ipc/types/Verdict";
import { errorWords } from "../words";
import styles from "./GitHub.module.css";
import { useOpenOnGitHub, useWriteReview } from "./queries";
import { MOST_LETTERS } from "./Remarks";
import { draftedWords, goesWords } from "./words";

export interface SendReviewProps {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  readonly review: Review;
  readonly onClose: () => void;
}

/** What a review comes to and what it says as a whole, before it goes to GitHub. */
export function SendReview({
  codebase,
  pull,
  review,
  onClose,
}: SendReviewProps) {
  const [verdict, setVerdict] = useState<Verdict>("comment");
  const [summary, setSummary] = useState(review.summary);
  const { summarize, send } = useWriteReview(codebase, pull.number);
  const page = useOpenOnGitHub(codebase);
  const { comments, revision } = review;
  const older = comments.filter(({ commit }) => commit !== pull.head).length;
  const apps = comments.flatMap(({ authorApp }) => authorApp ?? []);
  const needsWords =
    verdict === "requestChanges" ||
    (verdict === "comment" && comments.length === 0);
  const isPending = summarize.isPending || send.isPending;
  const error = send.error ?? summarize.error ?? page.error;

  /** Keeps what was written, also when it is not sent now. */
  const keep = async () => {
    if (summary.trim() !== review.summary)
      await summarize.mutateAsync({ revision, summary });
  };
  const close = () => {
    if (isPending) return;
    // They were told already that it cannot be kept.
    if (summarize.error) onClose();
    else void keep().then(onClose, () => {});
  };
  const submit = async () => {
    await keep();
    await send.mutateAsync({ head: pull.head, verdict });
    onClose();
  };

  return (
    <Dialog
      title={`Review #${pull.number}`}
      action="Send to GitHub"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => {
        // The mutation has the reason of a failure.
        void submit().catch(() => {});
      }}
      onClose={close}
      apart={
        send.error && (
          <Button icon="open" onPress={() => page.mutate(pull.number)}>
            Open on GitHub
          </Button>
        )
      }
    >
      <RadioGroup
        value={verdict}
        onChange={(verdict) => setVerdict(verdict as Verdict)}
        className={styles.verdicts}
      >
        <Label className={styles.label}>Your review</Label>
        <Choice
          value="comment"
          name="Comment"
          about="Say something without a decision."
        />
        <Choice
          value="approve"
          name="Approve"
          about="It can be merged."
          isDisabled={pull.isOwn}
        />
        <Choice
          value="requestChanges"
          name="Request changes"
          about="Something has to change before it is merged."
          isDisabled={pull.isOwn}
        />
      </RadioGroup>
      {pull.isOwn && (
        <p className={styles.small}>
          You made this pull request, and GitHub lets nobody approve their own.
        </p>
      )}
      <TextArea
        label={needsWords ? "Summary" : "Summary, if you like"}
        value={summary}
        onChange={setSummary}
        validate={(text) =>
          needsWords && !text.trim()
            ? verdict === "comment"
              ? "Write what you want to say."
              : "Write what has to change."
            : null
        }
        maxLength={MOST_LETTERS}
        rows={4}
      />
      <p className={styles.small}>{goesWords(comments.length, older)}</p>
      {apps.length > 0 && <p className={styles.small}>{draftedWords(apps)}</p>}
    </Dialog>
  );
}

function Choice({
  value,
  name,
  about,
  isDisabled = false,
}: {
  readonly value: Verdict;
  readonly name: string;
  readonly about: string;
  readonly isDisabled?: boolean;
}) {
  return (
    <Radio value={value} isDisabled={isDisabled} className={styles.verdict}>
      <span className={styles.dot} />
      <span className={styles.name}>{name}</span>
      <span className={styles.small}>{about}</span>
    </Radio>
  );
}
