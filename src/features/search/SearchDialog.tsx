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
import { shownKeys } from "../../components/keymap/keymap";
import { useKeys } from "../../components/keymap/useKeys";
import { Marked } from "../../components/Marked";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FoundFiles } from "../../ipc/types/FoundFiles";
import type { FoundGroup } from "../../ipc/types/FoundGroup";
import type { FoundLines } from "../../ipc/types/FoundLines";
import type { FoundRecord } from "../../ipc/types/FoundRecord";
import { nameOf } from "../code/places";
import { useCodeText } from "../code/queries";
import { errorWords } from "../words";
import { isOfCode, kindsWith, type SearchKind, searchKinds } from "./kinds";
import { type SearchPlace, useFoundCode, useFoundRecords } from "./queries";
import {
  fileResults,
  lineResults,
  recordResults,
  type Result,
  type Target,
} from "./results";
import { useWorkspaceName } from "../workspaces/queries";
import styles from "./SearchDialog.module.css";

/** How many rows Page Up and Page Down go. */
const PAGE = 8;

/** How many of each kind are among all of them. */
const FEW = 5;

/** How much has to be typed for the text in the code. One letter is on nearly every line. */
const LEAST_OF_LINES = 2;

export interface SearchDialogProps {
  readonly place: SearchPlace;
  /** What is looked through, in words, such as the name of the project. */
  readonly placeName: string;
  /** The names of the projects by their ids, where all of them are looked through. */
  readonly projectNames?: ReadonlyMap<string, string>;
  /** The codebase that is open, with its name. */
  readonly code?: {
    readonly codebase: CodebaseOfProject;
    readonly name: string;
  };
  readonly kind: SearchKind;
  readonly onKind: (kind: SearchKind) => void;
  /** What is typed, which is there again the next time. */
  readonly sought: string;
  readonly onSought: (sought: string) => void;
  /** Opens a file, at a place in it when that was found. */
  readonly onOpenFile: (path: string, place?: CodePlace) => void;
  readonly onOpenRecord: (record: FoundRecord) => void;
  /** Called when the person leaves with Escape or a press beside it. */
  readonly onClose: () => void;
}

interface Group {
  readonly kind: Exclude<SearchKind, "all"> | "projects";
  readonly name: string;
  readonly results: readonly Result[];
  /** Whether there are more than these. */
  readonly isCut: boolean;
  /** Whether these are of what is typed by now. */
  readonly isSettled: boolean;
}

/** A row that opens what was found, or the one that leads to all of its kind. */
type Row = Result | { readonly id: string; readonly all: SearchKind };

/**
 * Finds what was written in Strander, the files of the open codebase by their names, and text in them, while the person
 * types. The focus stays in the field, and the arrows choose a row, as in a menu that is searched. React Aria's own needs
 * all of its rows at once, and these come later.
 */
export function SearchDialog({
  place,
  placeName,
  projectNames,
  code,
  kind,
  onKind,
  sought,
  onSought,
  onOpenFile,
  onOpenRecord,
  onClose,
}: SearchDialogProps) {
  const { ask, nothing } = searchKinds[kind];
  const kinds = kindsWith(code !== undefined);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [chosen, setChosen] = useState(0);
  /** Whether the person pressed Return before what they typed was found. */
  const [isAwaited, setAwaited] = useState(false);

  const { groups, error, retry } = useGroups({
    place,
    projectNames,
    codebase: code?.codebase,
    kind,
    sought: sought.trim() && sought,
  });
  const isAll = kind === "all";
  const shown = groups
    .filter(({ results }) => results.length > 0)
    .map((group) => ({ ...group, rows: isAll ? fewOf(group) : group.results }));
  const rows: readonly Row[] = shown.flatMap(({ rows }) => rows);
  const at = Math.min(chosen, rows.length - 1);
  const row = rows.at(at);
  const chosenKind = shown.find(({ rows }) => row && rows.includes(row))?.kind;
  const isSettled = groups.every(({ isSettled }) => isSettled);
  // What comes later stands below, so a row stays once everything above it is there.
  const isRowSettled =
    row !== undefined &&
    groups
      .slice(0, groups.findIndex(({ kind }) => kind === chosenKind) + 1)
      .every(({ isSettled }) => isSettled);
  const target = row && "opens" in row ? row.opens : undefined;

  const change = (kind: SearchKind) => {
    setChosen(0);
    setAwaited(false);
    onKind(kind);
    field.current?.focus();
  };
  const openTarget = (target: Target) =>
    "record" in target
      ? onOpenRecord(target.record)
      : onOpenFile(target.path, target.place);
  const open = (row: Row) =>
    "all" in row ? change(row.all) : openTarget(row.opens);
  const openAwaited = useEffectEvent(() => {
    if (target) openTarget(target);
  });
  useEffect(() => {
    if (isAwaited && isRowSettled) openAwaited();
  }, [isAwaited, isRowSettled]);
  const changeTo = (kind: SearchKind) => {
    if (kinds.includes(kind)) change(kind);
  };
  useKeys(
    {
      searchAll: () => changeTo("all"),
      findFile: () => changeTo("files"),
      findInCode: () => changeTo("lines"),
    },
    { isInDialog: true },
  );

  useEffect(() => field.current?.select(), []);
  useEffect(() => {
    list.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView?.({ block: "nearest" });
  }, [at, row?.id]);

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
      if (row && isRowSettled) open(row);
      else if (!isSettled) setAwaited(true);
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
        <Dialog aria-label="Search" className={styles.dialog}>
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
            {kinds.map((kind) => {
              const words = searchKinds[kind];
              const keys = "action" in words && shownKeys(words.action);
              return (
                <ToggleButton key={kind} id={kind} className={styles.kind}>
                  {words.name}
                  {keys && <kbd>{keys}</kbd>}
                </ToggleButton>
              );
            })}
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
              {isSettled && !isAll && groups[0] && countWords(groups[0])}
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
            {shown.map((group) => (
              <div
                key={group.kind}
                role="group"
                aria-label={group.name}
                data-kind={group.kind}
              >
                {isAll && (
                  <div aria-hidden className={styles.heading}>
                    {group.name}
                  </div>
                )}
                {group.rows.map((row) => {
                  const index = rows.indexOf(row);
                  return (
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
                      {"all" in row ? (
                        <span className={styles.all}>{allWords(group)}</span>
                      ) : (
                        <Found result={row} />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {error && (
            <div className={styles.note}>
              <Banner onRetry={retry}>{errorWords(error)}</Banner>
            </div>
          )}
          {groups.length > 0 && isSettled && !error && rows.length === 0 && (
            <p className={styles.nothing}>
              {groups.some(({ isCut }) => isCut)
                ? `${nothing} Only the first 500,000 files were looked through.`
                : nothing}
            </p>
          )}
          {code && kind === "lines" && target && "path" in target && (
            <Preview
              codebase={code.codebase}
              path={target.path}
              place={target.place!}
            />
          )}
          <footer className={styles.footer}>
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> Choose
            </span>
            <span>
              <kbd>↩</kbd> Open
            </span>
            <span className={styles.scope}>
              In {code && isOfCode(kind) ? code.name : placeName}
            </span>
          </footer>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

const NONE: FoundGroup = { records: [], isCut: false };

/** What was found of the chosen kind, or of each one, in the order that they are listed in: what is quick to find first. */
function useGroups({
  place,
  projectNames,
  codebase,
  kind,
  sought,
}: Pick<SearchDialogProps, "place" | "projectNames" | "kind" | "sought"> & {
  readonly codebase?: CodebaseOfProject;
}) {
  const isAll = kind === "all";
  const workspaceName = useWorkspaceName(place.workspaceId);
  const asks = (one: SearchKind) =>
    sought && (isAll || kind === one) ? sought : undefined;
  const records = useFoundRecords(place, asks("items") ?? asks("tickets"));
  const files = useFoundCode<FoundFiles>(
    "find_code_files",
    codebase,
    asks("files"),
  );
  const lines = useFoundCode<FoundLines>(
    "find_code_lines",
    codebase,
    sought.trim().length >= LEAST_OF_LINES ? asks("lines") : undefined,
  );
  const placeOf = ({ what, projectId }: FoundRecord) =>
    projectNames && what.type !== "project"
      ? projectId
        ? projectNames.get(projectId)
        : workspaceName
      : undefined;
  const isThere = ({ data, error, isPlaceholderData }: typeof records) =>
    error !== null || (data !== undefined && !isPlaceholderData);
  const ofRecords = (
    kind: "projects" | "items" | "tickets",
    name: string,
  ): Group => {
    const { records: found, isCut } = records.data?.[kind] ?? NONE;
    return {
      kind,
      name,
      results: recordResults(found, sought, placeOf),
      isCut,
      isSettled: isThere(records),
    };
  };
  const groups: Group[] = [];
  if (isAll && sought) groups.push(ofRecords("projects", "Projects"));
  if (asks("items")) groups.push(ofRecords("items", searchKinds.items.name));
  if (asks("tickets"))
    groups.push(ofRecords("tickets", searchKinds.tickets.name));
  if (codebase && asks("files"))
    groups.push({
      kind: "files",
      name: searchKinds.files.name,
      results: fileResults(files.data),
      isCut: files.data?.isCut ?? false,
      isSettled:
        files.error !== null ||
        (files.data !== undefined && !files.isPlaceholderData),
    });
  if (codebase && asks("lines") && sought.trim().length >= LEAST_OF_LINES)
    groups.push({
      kind: "lines",
      name: searchKinds.lines.name,
      results: lineResults(lines.data),
      isCut: lines.data?.isCut ?? false,
      isSettled:
        lines.error !== null ||
        (lines.data !== undefined && !lines.isPlaceholderData),
    });
  const failed = [records, files, lines].filter(({ error }) => error);
  return {
    groups,
    error: failed.at(0)?.error,
    retry: () => failed.forEach((query) => void query.refetch()),
  };
}

/** The first ones of a group, with a row that leads to all of them when there are more. */
function fewOf({ kind, results, isCut }: Group): readonly Row[] {
  const few = results.slice(0, FEW);
  return kind === "projects" || (few.length === results.length && !isCut)
    ? few
    : [...few, { id: `all-${kind}`, all: kind }];
}

/** What was found, in a row. */
function Found({ result }: { readonly result: Result }) {
  const { icon, name, nameMarks = [], project } = result;
  return (
    <>
      {icon}
      {name && (
        <span className={styles.name}>
          <Marked text={name} marks={nameMarks} />
        </span>
      )}
      <span className={styles.text}>
        <Marked text={result.text} marks={result.marks} />
      </span>
      <span className={styles.where}>
        <Marked text={result.where} marks={result.whereMarks} />
      </span>
      {project && (
        <span className={styles.project}>
          <Marked text={project} marks={[]} />
        </span>
      )}
    </>
  );
}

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

const allWords = ({ results, isCut }: Group) =>
  isCut ? "Show more" : `Show all ${results.length}`;

function countWords({ kind, results: { length }, isCut }: Group) {
  if (length === 0 || kind === "projects") return "";
  const { one } = searchKinds[kind];
  return isCut
    ? `The first ${length} ${one}s`
    : `${length} ${one}${length === 1 ? "" : "s"}`;
}
