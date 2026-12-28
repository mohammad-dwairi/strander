import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { IconButton } from "../Button";
import { Icon } from "../Icon";
import { ContextMenu, MenuItem, MenuLine } from "../Menu";
import {
  type CodeDiff,
  createCodeDiff,
  type DiffMenu,
  type DiffRollback,
} from "./codeDiff";
import { afterClosing } from "./codeMenu";
import styles from "./DiffView.module.css";
import type { DiffLines, DiffSide } from "./lineNotes";
import { TextItems } from "./TextItems";

/** Something that stands under a line. A line has one at most. */
export interface DiffNote {
  readonly side: DiffSide;
  readonly line: number;
  readonly content: ReactNode;
}

export interface DiffNotes {
  readonly all: readonly DiffNote[];
  /** Whether a person can write beside a line. */
  readonly takes: (side: DiffSide, line: number) => boolean;
  readonly onLines: (lines: DiffLines) => void;
  /** Said when they ask for it where they cannot. */
  readonly refusal: string;
}

export interface DiffViewProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly before: string;
  readonly now: string;
  /** What stands over each side. */
  readonly sides?: { readonly before: string; readonly now: string };
  /** What is said of single lines. Whether there is any at all stays as it was at first. */
  readonly notes?: DiffNotes;
  /** What puts a change back. Without it, nobody is offered to. */
  readonly rollback?: DiffRollback;
}

const SINCE_COMMIT = { before: "HEAD", now: "Working tree" };

/** What a file was and what it is, beside each other. */
export function DiffView({
  name,
  before,
  now,
  sides = SINCE_COMMIT,
  notes,
  rollback,
}: DiffViewProps) {
  const [first] = useState({
    before,
    now,
    hasNotes: notes !== undefined,
    labels: {
      before: `${name}, ${sides.before}`,
      now: `${name}, ${sides.now}`,
    },
  });
  const [diff, setDiff] = useState<CodeDiff>();
  const [isRefused, setRefused] = useState(false);
  const [menu, setMenu] = useState<DiffMenu>();
  const closeMenu = () => setMenu(undefined);
  const host = useCallback(
    (host: HTMLDivElement) => {
      const diff = createCodeDiff({ name, ...first });
      const unmount = diff.mount(host);
      setDiff(diff);
      return () => {
        unmount();
        diff.dispose();
        setDiff(undefined);
      };
    },
    [name, first],
  );
  useEffect(() => diff?.show(before, now), [diff, before, now]);
  useEffect(() => diff?.letRollBack(rollback), [diff, rollback]);
  useEffect(() => diff?.hearMenu(setMenu), [diff]);
  useEffect(
    () =>
      diff?.letWrite(
        notes && {
          takes: notes.takes,
          onLines(lines) {
            setRefused(!lines);
            if (lines) notes.onLines(lines);
          },
        },
      ),
    [diff, notes],
  );
  return (
    <div className={styles.diff}>
      <div className={styles.sides} data-has-notes={notes && true}>
        <span>{sides.before}</span>
        <span>{sides.now}</span>
        {notes && (
          <IconButton
            icon="comment"
            label="Comment on the selected lines"
            keysOf="comment"
            onPress={() => diff?.write()}
          />
        )}
        <IconButton
          icon="up"
          label="Previous change"
          keysOf="previousChange"
          onPress={() => diff?.toPrevious()}
        />
        <IconButton
          icon="down"
          label="Next change"
          keysOf="nextChange"
          onPress={() => diff?.toNext()}
        />
      </div>
      {notes && (
        <p role="status" className={styles.refusal}>
          {isRefused && notes.refusal}
        </p>
      )}
      <div ref={host} className={styles.view} />
      {diff &&
        notes?.all.map(({ side, line, content }) => (
          <Note key={`${side} ${line}`} diff={diff} side={side} line={line}>
            {content}
          </Note>
        ))}
      {menu && (
        <ContextMenu label="Code" at={menu.at} onClose={closeMenu}>
          <TextItems text={menu.text} onClose={closeMenu} />
          {(menu.rollBack || menu.write) && <MenuLine />}
          {menu.rollBack && (
            <MenuItem
              icon={<Icon name="rollback" />}
              name="Rollback"
              keysOf="rollbackLines"
              onAction={menu.rollBack}
            />
          )}
          {menu.write && (
            <MenuItem
              icon={<Icon name="comment" />}
              name="Comment on the lines"
              keysOf="comment"
              onAction={afterClosing(closeMenu, menu.write)}
            />
          )}
        </ContextMenu>
      )}
    </div>
  );
}

function Note({
  diff,
  side,
  line,
  children,
}: {
  readonly diff: CodeDiff;
  readonly side: DiffSide;
  readonly line: number;
  readonly children: ReactNode;
}) {
  const [element] = useState(() => {
    const element = document.createElement("div");
    element.className = styles.note;
    return element;
  });
  useLayoutEffect(
    () => diff.addNote(side, line, element),
    [diff, side, line, element],
  );
  return createPortal(children, element);
}
