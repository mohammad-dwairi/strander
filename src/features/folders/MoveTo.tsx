import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import {
  Autocomplete,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  SearchField,
  useFilter,
} from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Dialog } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Marked } from "../../components/Marked";
import type { Destination } from "../../ipc/types/Destination";
import type { Folder } from "../../ipc/types/Folder";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import type { Workspace } from "../../ipc/types/Workspace";
import { Mark } from "../Mark";
import { errorWords } from "../words";
import { WorkspaceMark } from "../workspaces/WorkspaceMark";
import styles from "./MoveTo.module.css";
import {
  useMoveElsewhere,
  useWorkspacesToMoveTo,
  type WorkspaceToMoveTo,
} from "./queries";
import { type Movable, pathTo, treeOf } from "./tree";

/** Somewhere that a thing can go. */
interface Place {
  readonly id: string;
  readonly to: Destination;
  readonly name: string;
  /** Its name after those of what it is in, for the search. */
  readonly path: string;
  readonly depth: number;
  readonly icon: ReactNode;
  /** Whether the thing is right there. */
  readonly isHere: boolean;
}

export interface MoveToProps {
  readonly what: Movable;
  /** The project, or the workspace itself, that it is in. */
  readonly from: ItemsOfPlace;
  /** Moves it within that. */
  readonly onMove: (to: string | null) => void;
  /** Saves what is typed in it, and says whether that is done. */
  readonly onLeave: () => Promise<boolean>;
  /** Called once it is in another project or workspace. */
  readonly onMoved: () => void;
  readonly onClose: () => void;
}

/** Finds where something goes by its name: a folder, a project or a workspace, however far it is. */
export function MoveTo({
  what,
  from,
  onMove,
  onLeave,
  onMoved,
  onClose,
}: MoveToProps) {
  const { contains } = useFilter({ sensitivity: "base" });
  const { places, isReading, error } = useWorkspacesToMoveTo();
  const elsewhere = useMoveElsewhere();
  const [typed, setTyped] = useState("");
  const [chosenId, setChosenId] = useState<string>();
  const [isUnsaved, setUnsaved] = useState(false);
  const [isLeaving, setLeaving] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const matching = (text: string) =>
    places
      .map((one) => ({
        workspace: one.workspace,
        rows: placesIn(one, what, from).filter(
          ({ path, isHere }) => !text || (!isHere && contains(path, text)),
        ),
      }))
      .filter(({ rows }) => rows.length > 0);
  const sought = typed.trim();
  const groups = matching(sought);
  const chosen = groups
    .flatMap(({ rows }) => rows)
    .find(({ id }) => id === chosenId);
  const nameOf = (id: string) =>
    places.find(({ workspace }) => workspace.id === id)?.workspace;

  const isPending = isLeaving || elsewhere.isPending;
  const move = async () => {
    if (!chosen || isPending) return;
    const { workspaceId, projectId, folderId } = chosen.to;
    if (workspaceId === from.workspaceId && projectId === from.projectId) {
      onMove(folderId);
      return onClose();
    }
    elsewhere.reset();
    setLeaving(true);
    const isSaved = await onLeave();
    setLeaving(false);
    setUnsaved(!isSaved);
    if (isSaved)
      elsewhere.mutate(
        { ...from, id: what.id, to: chosen.to },
        { onSuccess: onMoved },
      );
  };
  /** Return chooses the row that the arrows are at, and moves once that one is chosen. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    const at = list.current?.querySelector<HTMLElement>("[data-focused]");
    const id = at?.dataset.key;
    if (id && id !== chosenId) setChosenId(id);
    else void move();
  };
  const problem = isUnsaved
    ? "What you typed in it is not saved yet, so it was not moved. Try again."
    : elsewhere.error
      ? errorWords(elsewhere.error)
      : undefined;
  return (
    <Dialog
      title={`Move “${what.name}” to`}
      action={chosen && `Move to ${chosen.name}`}
      isPending={isPending}
      problem={problem}
      onSubmit={() => void move()}
      onClose={onClose}
    >
      {error && <Banner>{errorWords(error)}</Banner>}
      <Autocomplete
        onInputChange={(text) => {
          setTyped(text);
          const first = text.trim() && matching(text.trim())[0]?.rows[0];
          setChosenId(first ? first.id : undefined);
        }}
      >
        <SearchField aria-label="Find a place" autoFocus>
          <Input
            placeholder="Find a place"
            onKeyDownCapture={onKeyDown}
            className={styles.find}
          />
        </SearchField>
        <ListBox
          ref={list}
          aria-label="Places"
          className={styles.list}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={chosen ? [chosen.id] : []}
          onSelectionChange={(keys) => {
            for (const id of keys) setChosenId(String(id));
          }}
          renderEmptyState={() =>
            isReading ? null : (
              <p className={styles.nothing}>
                {sought
                  ? "No other place has that name."
                  : "There is no other place yet. Create a folder, a project or a workspace first."}
              </p>
            )
          }
        >
          {groups.map(({ workspace, rows }) => (
            <ListBoxSection key={workspace.id} id={`in ${workspace.id}`}>
              <Header className={styles.heading}>{workspace.name}</Header>
              {rows.map(({ id, name, path, depth, icon, isHere }) => (
                <ListBoxItem
                  key={id}
                  id={id}
                  textValue={path}
                  isDisabled={isHere}
                  className={styles.row}
                  style={{ paddingLeft: 8 + (sought ? 0 : depth * 24) }}
                >
                  {icon}
                  <span className={styles.name}>
                    <Marked text={sought ? path : name} marks={[]} />
                  </span>
                  {isHere && <span className={styles.here}>It is here</span>}
                </ListBoxItem>
              ))}
            </ListBoxSection>
          ))}
        </ListBox>
      </Autocomplete>
      {chosen && (
        <Consequences
          from={from}
          to={chosen.to}
          left={nameOf(from.workspaceId)}
          entered={nameOf(chosen.to.workspaceId)}
        />
      )}
    </Dialog>
  );
}

/** What is not the same once it is in another project or workspace. */
function Consequences({
  from,
  to,
  left,
  entered,
}: {
  readonly from: ItemsOfPlace;
  readonly to: Destination;
  readonly left?: Workspace;
  readonly entered?: Workspace;
}) {
  if (!left || !entered) return null;
  if (left.id === entered.id && from.projectId === to.projectId) return null;
  return (
    <p className={styles.note}>
      {left.id !== entered.id &&
        (entered.isPersonal
          ? `It leaves ${left.name} and is only yours then. AI apps see it there only if you let them use Personal. `
          : `It leaves ${left.name} and belongs to ${entered.name} then. ${
              left.isPersonal
                ? "The AI apps you allowed can see it there. "
                : ""
            }`)}
      Its links to what stays behind are removed.
    </p>
  );
}

/** Everything in a workspace that the thing can go to, each place with its folders right below it. */
function placesIn(
  { workspace, folders, projects }: WorkspaceToMoveTo,
  what: Movable,
  from: ItemsOfPlace,
): readonly Place[] {
  const workspaceId = workspace.id;
  const within = (
    projectId: string | null,
    folders: readonly Folder[],
    top: Pick<Place, "name" | "path" | "icon">,
  ): readonly Place[] => {
    const isOwn =
      workspaceId === from.workspaceId && projectId === from.projectId;
    const isTop = isOwn && what.from === null;
    // The heading names the workspace already.
    const hasTop = !(isTop && projectId === null);
    const rows = inOrder(folders)
      // A folder goes neither into itself nor into one that is in it.
      .filter(
        (folder) =>
          !isOwn ||
          !pathTo(folders, folder.id).some(({ id }) => id === what.id),
      )
      .map((folder): Place => {
        const path = pathTo(folders, folder.id);
        return {
          id: folder.id,
          to: { workspaceId, projectId, folderId: folder.id },
          name: folder.name,
          path: [
            ...(projectId ? [top.name] : []),
            ...path.map(({ name }) => name),
          ].join(" / "),
          depth: path.length - (hasTop ? 0 : 1),
          icon: <Icon name="folder" />,
          isHere: isOwn && folder.id === what.from,
        };
      });
    const own: Place = {
      ...top,
      id: projectId ?? workspaceId,
      to: { workspaceId, projectId, folderId: null },
      depth: 0,
      isHere: isTop,
    };
    return hasTop ? [own, ...rows] : rows;
  };
  return [
    ...within(null, folders, {
      name: workspace.name,
      path: workspace.name,
      icon: <WorkspaceMark workspace={workspace} size="small" />,
    }),
    ...projects.flatMap(({ project: { id, colour, details }, folders }) =>
      within(id, folders, {
        name: details.name,
        path: details.name,
        icon: <Mark name={details.name} colour={colour} size="small" />,
      }),
    ),
  ];
}

/** The folders as the contents have them from the top. */
function inOrder(folders: readonly Folder[]): readonly Folder[] {
  type Rows = ReturnType<typeof treeOf>;
  const flat = (rows: Rows): Folder[] =>
    rows.flatMap((row) => (row.folder ? [row.folder, ...flat(row.rows)] : []));
  return flat(treeOf(folders, []));
}
