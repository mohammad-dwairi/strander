import { Button } from "../../../components/controls";
import { Markdown } from "../../../components/markdown";
import type { Remark } from "../../../ipc/types/remark";
import { nameOf } from "../../../records/codebase";
import { remarkWords } from "../../../records/pull-request";
import { sentenceMoment } from "../../../records/words";
import styles from "../github.module.css";

/** Something that somebody said, with what others answered. */
export function OneRemark({
  remark,
  now,
  onOpenFile,
}: {
  readonly remark: Remark;
  readonly now: Date;
  /** Shows what was changed in a file. Nothing where that is on screen already. */
  readonly onOpenFile?: (path: string) => void;
}) {
  const { kind, author, at, text, path, line, replies } = remark;
  const place =
    path && `${nameOf(path)}${line === null ? "" : `, line ${line}`}`;
  return (
    <div className={styles.remark}>
      <p className={styles.who}>
        <strong>{author}</strong>{" "}
        {kind === "onFile" && !onOpenFile ? "commented" : remarkWords[kind]}{" "}
        {kind === "onFile" &&
          onOpenFile &&
          (path && place ? (
            <Button kind="quiet" onPress={() => onOpenFile(path)}>
              {place}
            </Button>
          ) : (
            "a file"
          ))}{" "}
        {sentenceMoment(at, now)}
        {remark.isResolved && <span className={styles.mark}>Resolved</span>}
        {remark.isOutdated && <span className={styles.mark}>Outdated</span>}
      </p>
      {text.trim() && <Markdown text={text} level={3} />}
      {replies.length > 0 && (
        <ol className={styles.replies}>
          {replies.map((reply, index) => (
            <li key={`${reply.at} ${index}`}>
              <p className={styles.who}>
                <strong>{reply.author}</strong> answered{" "}
                {sentenceMoment(reply.at, now)}
              </p>
              <Markdown text={reply.text} level={3} />
            </li>
          ))}
        </ol>
      )}
      {remark.isCut && (
        <p className={styles.quiet}>There are more answers on GitHub.</p>
      )}
    </div>
  );
}
