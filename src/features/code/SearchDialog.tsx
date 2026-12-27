import {
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import {
  Dialog,
  Modal,
  ModalOverlay,
  ToggleButton,
  ToggleButtonGroup,
} from "react-aria-components";
import { Banner } from "../../components/Banner";
import type { CodePlace } from "../../components/code/codePlace";
import { CodePreview } from "../../components/code/CodePreview";
import { Icon } from "../../components/Icon";
import { type Mark, Marked, marksWithin } from "../../components/Marked";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FoundFiles } from "../../ipc/types/FoundFiles";
import type { FoundLines } from "../../ipc/types/FoundLines";
import { errorWords } from "../words";
import { FileIcon } from "./FileIcon";
import { nameOf } from "./places";
import { useCodeText, useFound } from "./queries";
import styles from "./SearchDialog.module.css";

/** What can be looked for, each with the key that opens it with ⇧⌘. */
export const searchKinds = {
  files: {
    name: "Files",
    key: "o",
    command: "find_code_files",
    ask: "Name of a file",
    nothing: "No file has that name.",
    /** How much has to be typed. One letter is on nearly every line. */
    least: 1,
  },
  lines: {
    name: "Text in the code",
    key: "f",
    command: "find_code_lines",
    ask: "Text in the code",
    nothing: "No file has that text.",
    least: 2,
  },
} as const;
export type SearchKind = keyof typeof searchKinds;

/** How many rows Page Up and Page Down go. */
const PAGE = 8;

export interface SearchDialogProps {
  readonly codebase: CodebaseOfProject;
  /** The name of the codebase. */
  readonly name: string;
  readonly kind: SearchKind;
  readonly onKind: (kind: SearchKind) => void;
  /** What is typed, which is there again the next time. */
  readonly sought: string;
  readonly onSought: (sought: string) => void;
  /** Opens a file, at a place in it when that was found. */
  readonly onOpen: (path: string, place?: CodePlace) => void;
  /** Called when the person leaves with Escape or a press beside it. */
  readonly onClose: () => void;
}

interface Row {
  readonly id: string;
  readonly path: string;
  readonly text: string;
  readonly marks: readonly Mark[];
  /** What tells it from others with the same text. */
  readonly where: string;
  readonly whereMarks: readonly Mark[];
  readonly place?: CodePlace;
}

/**
 * Finds files by their names, and text in them, while the person types. The focus stays in the field, and the arrows
 * choose a row, as in a menu that is searched. React Aria's own needs all of its rows at once, and these come later.
 */
export function SearchDialog({
  codebase,
  name,
  kind,
  onKind,
  sought,
  onSought,
  onOpen,
  onClose,
}: SearchDialogProps) {
  const { command, ask, nothing, least } = searchKinds[kind];
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [chosen, setChosen] = useState(0);
  /** Whether the person pressed Return before what they typed was found. */
  const [isAwaited, setAwaited] = useState(false);

  const isEnough = sought.trim().length >= least;
  const { data, error, isPlaceholderData, refetch } = useFound(
    command,
    codebase,
    isEnough ? sought : undefined,
  );
  const rows = data && isEnough ? rowsOf(data) : [];
  const isSettled = data !== undefined && !isPlaceholderData;
  const at = Math.min(chosen, rows.length - 1);
  const row = rows.at(at);

  const open = ({ path, place }: Row) => onOpen(path, place);
  const openAwaited = useEffectEvent(() => {
    if (row) open(row);
  });
  useEffect(() => {
    if (isAwaited && isSettled) openAwaited();
  }, [isAwaited, isSettled]);

  useEffect(() => field.current?.select(), []);
  useEffect(() => {
    list.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView?.({ block: "nearest" });
  }, [at, row?.id]);

  const change = (kind: SearchKind) => {
    setChosen(0);
    setAwaited(false);
    onKind(kind);
    field.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: PAGE,
      PageUp: -PAGE,
    }[event.key];
    // Return ends a word that is put together from several keys, as in Japanese.
    if (event.nativeEvent.isComposing) return;
    if (step) {
      event.preventDefault();
      setChosen(Math.max(0, Math.min(at + step, rows.length - 1)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (isSettled && row) open(row);
      else if (isEnough && !isSettled) setAwaited(true);
    } else if (event.shiftKey && (event.metaKey || event.ctrlKey)) {
      const other = kinds.find(
        (kind) => searchKinds[kind].key === event.key.toLowerCase(),
      );
      if (other) change(other);
    }
  };

  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog aria-label={`Search in ${name}`} className={styles.dialog}>
          <ToggleButtonGroup
            aria-label="Look for"
            className={styles.kinds}
            disallowEmptySelection
            selectedKeys={[kind]}
            onSelectionChange={(keys) => {
              const next = kinds.find((kind) => keys.has(kind));
              if (next) change(next);
            }}
          >
            {kinds.map((kind) => (
              <ToggleButton key={kind} id={kind} className={styles.kind}>
                {searchKinds[kind].name}
                <kbd>⇧⌘{searchKinds[kind].key.toUpperCase()}</kbd>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <div className={styles.field}>
            <Icon name="find" />
            <input
              ref={field}
              autoFocus
              role="combobox"
              aria-label={ask}
              aria-autocomplete="list"
              aria-expanded={rows.length > 0}
              aria-controls={listId}
              aria-activedescendant={row && `${listId}-${at}`}
              placeholder={ask}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              maxLength={200}
              value={sought}
              onChange={(event) => {
                setChosen(0);
                setAwaited(false);
                onSought(event.target.value);
              }}
              onKeyDown={onKeyDown}
            />
            <span role="status" className={styles.count}>
              {isSettled && isEnough && countWords(kind, rows.length, data)}
            </span>
          </div>
          <div
            ref={list}
            id={listId}
            role="listbox"
            aria-label={searchKinds[kind].name}
            data-kind={kind}
            className={styles.rows}
          >
            {rows.map((row, index) => (
              <div
                key={row.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === at}
                className={styles.row}
                // The focus stays in the field.
                onMouseDown={(event) => event.preventDefault()}
                // Only when the pointer moves, and not when the rows do under it.
                onPointerMove={() => index !== at && setChosen(index)}
                onClick={() => open(row)}
              >
                <FileIcon name={nameOf(row.path)} />
                <span className={styles.text}>
                  <Marked text={row.text} marks={row.marks} />
                </span>
                <span className={styles.where}>
                  <Marked text={row.where} marks={row.whereMarks} />
                </span>
              </div>
            ))}
          </div>
          {error && (
            <div className={styles.note}>
              <Banner onRetry={() => void refetch()}>
                {errorWords(error)}
              </Banner>
            </div>
          )}
          {isEnough && isSettled && rows.length === 0 && (
            <p className={styles.nothing}>
              {data.isCut
                ? `${nothing} Only the first 500,000 files were looked through.`
                : nothing}
            </p>
          )}
          {row?.place && (
            <Preview codebase={codebase} path={row.path} place={row.place} />
          )}
          <footer className={styles.footer}>
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> Choose
            </span>
            <span>
              <kbd>↩</kbd> Open
            </span>
            <span className={styles.scope}>In {name}</span>
          </footer>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

const kinds = Object.keys(searchKinds) as SearchKind[];

/** The lines around what was found, as the disk has them. */
function Preview({
  codebase,
  path,
  place,
}: {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  readonly place: CodePlace;
}) {
  const { data, error } = useCodeText(codebase, path);
  return (
    <section aria-label="Preview" className={styles.preview}>
      <h2 className={styles.path}>
        <Marked text={path} marks={[]} />
      </h2>
      {error && <p className={styles.nothing}>{errorWords(error)}</p>}
      {/* The text of the file before stays without its mark, which is of another one. */}
      {data?.path === path && (
        <CodePreview name={nameOf(path)} text={data.text} place={place} />
      )}
    </section>
  );
}

function rowsOf(found: FoundFiles | FoundLines): readonly Row[] {
  if ("files" in found)
    return found.files.map(({ path, marks }) => {
      const start = path.length - nameOf(path).length;
      return {
        id: path,
        path,
        text: path.slice(start),
        marks: marksWithin(marks, start, path.length),
        where: path.slice(0, Math.max(start - 1, 0)),
        whereMarks: marksWithin(marks, 0, start - 1),
      };
    });
  return found.lines.map(({ path, line, at, text, marks }) => ({
    id: `${path}:${line}`,
    path,
    text,
    marks,
    where: `${nameOf(path)}:${line}`,
    whereMarks: [],
    place: { line, at },
  }));
}

function countWords(
  kind: SearchKind,
  count: number,
  { isCut }: { readonly isCut: boolean },
) {
  if (count === 0) return "";
  const one = kind === "files" ? "file" : "line";
  return isCut
    ? `The first ${count} ${one}s`
    : `${count} ${one}${count === 1 ? "" : "s"}`;
}
