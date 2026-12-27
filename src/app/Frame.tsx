import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  useState,
} from "react";
import { v7 as newId } from "uuid";
import { Banner } from "../components/Banner";
import { dropRepeatedClick } from "../components/dropRepeatedClick";
import { Icon } from "../components/Icon";
import { MenuItem, MoreMenu } from "../components/Menu";
import { ResizeHandle } from "../components/ResizeHandle";
import { CanvasPage } from "../features/canvas/CanvasPage";
import { useFolders } from "../features/folders/queries";
import { idsIn, itemToMove, pathTo } from "../features/folders/tree";
import { useMove } from "../features/folders/useMove";
import { Activity } from "../features/home/Activity";
import { nothingCaptured } from "../features/home/Capture";
import { Home } from "../features/home/Home";
import { DeleteItem } from "../features/items/DeleteItem";
import { Details } from "../features/items/Details";
import { ItemActions } from "../features/items/ItemActions";
import { ItemList } from "../features/items/ItemList";
import { ItemPage } from "../features/items/ItemPage";
import { NewItem } from "../features/items/NewItem";
import { RenameItem } from "../features/items/RenameItem";
import {
  copyName,
  detailsOf,
  emptyDetails,
  nextScratchName,
} from "../features/items/draft";
import { projectKinds } from "../features/items/kindWords";
import {
  useCopyItem,
  useCreateItem,
  useItems,
} from "../features/items/queries";
import type { Writings } from "../features/items/writings";
import { DeleteProject } from "../features/projects/DeleteProject";
import { EditProject, NewProject } from "../features/projects/ProjectForm";
import { ProjectHome } from "../features/projects/ProjectHome";
import { useProjects } from "../features/projects/queries";
import { TerminalPanel } from "../features/terminal/TerminalPanel";
import { type Terminals, useTerminals } from "../features/terminal/terminals";
import { errorWords } from "../features/words";
import { RenameWorkspace } from "../features/workspaces/WorkspaceForm";
import type { Folder } from "../ipc/types/Folder";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import type { RecentItem } from "../ipc/types/RecentItem";
import type { Workspace } from "../ipc/types/Workspace";
import { AllOf } from "./AllOf";
import { Contents } from "./Contents";
import type { ItemTask } from "./ContentsMenu";
import { FolderDialogs, type FolderTask } from "./FolderDialogs";
import styles from "./Frame.module.css";
import { type Listed, listedAt, listId, listWords } from "./lists";
import { useOpenRows } from "./openRows";
import {
  keepRecentProject,
  recentFirst,
  recentProjects,
} from "./recentProjects";
import { usePanelHeight, usePanelShown, usePanelWidth } from "./panelWidths";
import { Presenting } from "./Presenting";
import { ProjectTabs } from "./ProjectTabs";
import { StatusBar } from "./StatusBar";
import { Tabs } from "./Tabs";
import { TitleBar, Toolbar } from "./TitleBar";
import { useCommandKey } from "./useCommandKey";
import { hasOwnMenu } from "./useContextMenu";
import { useNow } from "./useNow";
import { usePlaces } from "./usePlaces";
import { usePresentKey } from "./usePresentKey";
import { useProjectKeys } from "./useProjectKeys";
import { useTerminalKey } from "./useTerminalKey";

type OpenDialog =
  | "rename-workspace"
  | "new-project"
  | "edit-project"
  | "delete-project"
  | `new-${(typeof projectKinds)[number]}`
  | "rename-item"
  | "delete-item";

export interface FrameProps {
  readonly workspace: Workspace;
  readonly writings: Writings;
  readonly terminals: Terminals;
  /** Goes back to the choice of a workspace. */
  readonly onLeave: () => void;
}

const NONE: readonly Project[] = [];

/** How many projects the title bar offers. All of them are on a page of their own. */
const RECENT = 6;

/**
 * An open workspace: the bars, the contents of what is open in it, and the home of the workspace or of one of its
 * projects, a page with all of a kind, or an item with its details.
 */
export function Frame({ workspace, writings, terminals, onLeave }: FrameProps) {
  const projects = useProjects(workspace.id);
  const now = useNow();
  const places = usePlaces(workspace.id);
  const [dialog, setDialog] = useState<OpenDialog>();
  /** The folder that a new item goes into, and the item that is to be renamed or deleted. */
  const [newIn, setNewIn] = useState<Folder>();
  const [chosenId, setChosenId] = useState<string>();
  const [task, setTask] = useState<FolderTask>();
  /** The document that is presented. */
  const [presentedId, setPresentedId] = useState<string>();
  /** Where the page of an item was pressed with the right button. */
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
  const [isContentsShown, setContentsShown] = usePanelShown("contents");
  const [captured, setCaptured] = useState(nothingCaptured);
  const [isNewOpen, setNewOpen] = useState(false);
  // Beside the contents, a narrow window would leave little of the page.
  const [hasRoom] = useState(() => window.innerWidth >= 1180);
  const [isDetailsShown, setDetailsShown] = useState(hasRoom);
  const [isActivityShown, setActivityShown] = usePanelShown(
    "activity",
    hasRoom,
  );
  const contentsWidth = usePanelWidth("contents", 298);
  const detailsWidth = usePanelWidth("details", 264);
  const activityWidth = usePanelWidth("activity", 280);
  const terminalHeight = usePanelHeight("terminal", 280);
  const terminal = useTerminals(terminals);
  const [recent, setRecent] = useState(() => recentProjects(workspace.id));
  const list = projects.data ?? [];
  const byRecent = recentFirst(list, recent);
  // A tab whose project is gone, or not read yet, is not drawn.
  const openProjects = places.projectIds.flatMap(
    (id) => list.find((other) => other.id === id) ?? [],
  );
  const project = list.find(({ id }) => id === places.projectId);
  const ofProject = useItems(workspace.id, project?.id);
  const own = useItems(workspace.id, null);
  const items = project ? ofProject : own;
  const here = {
    workspaceId: workspace.id,
    projectId: places.projectId ?? null,
  };
  const folders = useFolders(
    workspace.id,
    places.projectId ? project?.id : null,
  );
  const folderList = folders.data ?? [];
  const { move, sort, error: moveError, reset: forgetMove } = useMove(here);
  const copying = useCopyItem();
  const rows = useOpenRows(project?.id ?? workspace.id);
  const itemList = items.data ?? [];
  const listed = listedAt(places.itemId);
  const isHome = !listed && !itemList.some(({ id }) => id === places.itemId);
  /** Home itself, and not the home page of a project. */
  const isOwnHome = !project && isHome;
  const item = itemList.find(({ id }) => id === places.itemId);
  const place = item && {
    workspaceId: workspace.id,
    projectId: project?.id ?? null,
    id: item.id,
  };
  const openId = item?.id ?? (listed ? places.itemId : undefined);
  const hasDetails = item && item.kind !== "scratch";
  // Nothing is created while the list it goes into cannot be read: the core would refuse it too.
  const canCreate = projects.data !== undefined;
  const blocked: readonly Listed[] = [
    ...(items.data ? [] : projectKinds),
    ...(own.data ? [] : (["scratch"] as const)),
    ...(canCreate ? [] : (["project"] as const)),
  ];
  const newScratch = useCreateItem();
  const close = () => setDialog(undefined);
  const newKind = projectKinds.find((kind) => dialog === `new-${kind}`);
  // What is written is saved, and ends, wherever the person goes.
  const goTo = (id?: string) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === places.projectId) return;
    writings.end();
    forgetMove();
    copying.reset();
    if (id) setRecent(keepRecentProject(workspace.id, recent, id));
    places.goTo(id);
  };
  const goHome = () => {
    writings.end();
    forgetMove();
    places.goHome();
  };
  const closeProject = (id: string) => {
    // What is written in the one on screen goes on when another is closed.
    if (id !== project?.id) return void places.closeProject(id);
    writings.end();
    forgetMove();
    const next = places.closeProject(id);
    if (next) setRecent(keepRecentProject(workspace.id, recent, next));
  };
  /** Goes to an item, or to the page with all of a kind. */
  const openItem = (id: string, projectId?: string) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === openId) return;
    writings.end();
    forgetMove();
    copying.reset();
    places.openItem(id, projectId);
  };
  /** Goes to an item from a list of the whole workspace, in the project it is in. */
  const openRecent = ({ projectId, item }: RecentItem) => {
    if (projectId)
      setRecent(keepRecentProject(workspace.id, recent, projectId));
    openItem(item.id, projectId ?? undefined);
  };
  const closeItem = (id: string) => {
    // Only this one: another can be on screen, where the person goes on.
    writings.end(id);
    places.closeItem(id);
  };
  const createScratch = () => {
    if (newScratch.isPending) return;
    newScratch.mutate(
      {
        workspaceId: workspace.id,
        projectId: null,
        id: newId(),
        folderId: null,
        details: emptyDetails(nextScratchName(own.data ?? []), "scratch"),
      },
      { onSuccess: ({ id }) => openItem(id) },
    );
  };
  const create = (what: Listed, folder?: Folder) => {
    if (what === "scratch") return createScratch();
    setNewIn(folder);
    setDialog(`new-${what}`);
  };
  /** Creates a copy of an item right after it, and goes there. */
  const copy = (item: ItemSummary) => {
    if (copying.isPending) return;
    const { id, kind, folderId, title } = item;
    const writing = writings.all().get(id);
    const isScratch = kind === "scratch";
    const beside = idsIn(folderList, itemList, folderId, isScratch);
    const beforeId = beside[beside.indexOf(id) + 1] ?? null;
    copying.mutate(
      {
        from: { ...here, id },
        typed: writing && detailsOf(writing.draft, writing.saved.title),
        id: newId(),
        title: isScratch
          ? nextScratchName(itemList)
          : copyName(title, itemList),
        folderId,
      },
      {
        onSuccess: (created) => {
          openItem(created.id, project?.id);
          if (beforeId) {
            const what = { type: "item", id: created.id } as const;
            move(
              { ...what, name: created.details.title, from: folderId },
              { to: folderId, beforeId },
            );
          }
        },
      },
    );
  };
  const chosen = itemList.find(({ id }) => id === chosenId);
  const present = (id: string) => {
    openItem(id, project?.id);
    setPresentedId(id);
  };
  /** Opens the menu of the open item beside the pointer, on its page and on its tab. */
  const openMenu = (event: MouseEvent) => {
    if (!place || hasOwnMenu(event.nativeEvent)) return;
    event.preventDefault();
    setMenuAt({ x: event.clientX, y: event.clientY });
  };
  const doWithItem = (task: ItemTask, item: ItemSummary) => {
    if (task === "copy") return copy(item);
    if (task === "present") return present(item.id);
    setChosenId(item.id);
    setDialog(`${task}-item`);
  };
  const showAll = (what: Listed) =>
    openItem(listId(what), what === "project" ? undefined : project?.id);

  const isPresenting = place !== undefined && presentedId === place.id;
  const isCovered = dialog !== undefined || task !== undefined || isPresenting;
  const endPresenting = useCallback(() => setPresentedId(undefined), []);
  useTerminalKey(terminals, isCovered);
  useProjectKeys(isPresenting ? NONE : openProjects, project?.id, goTo);
  usePresentKey(
    item?.kind === "document" && !isCovered
      ? () => present(item.id)
      : undefined,
  );
  useCommandKey("n", { isCovered }, () => {
    setContentsShown(true);
    setNewOpen(true);
  });

  return (
    <div className={styles.window}>
      <TitleBar
        project={project}
        tabs={
          // The title bar names a project that is open alone, and Home has nothing to do with them.
          project &&
          openProjects.length > 1 && (
            <ProjectTabs
              projects={openProjects}
              openId={project.id}
              onGoTo={goTo}
              onClose={closeProject}
            />
          )
        }
      >
        <Toolbar
          workspace={workspace}
          project={project}
          open={openProjects}
          recent={byRecent
            .filter((other) => !openProjects.includes(other))
            .slice(0, RECENT)}
          isCovered={isCovered}
          onGoTo={goTo}
          onHome={() => (project ? goTo() : goHome())}
          onCloseProject={() => project && closeProject(project.id)}
          onShowAll={() => showAll("project")}
          onRenameWorkspace={() => setDialog("rename-workspace")}
          onSwitchWorkspace={onLeave}
        />
      </TitleBar>
      <div className={styles.middle}>
        <div className={styles.stripe}>
          <button
            type="button"
            aria-label="Contents"
            aria-pressed={isContentsShown}
            className={styles.switch}
            onClick={() => setContentsShown(!isContentsShown)}
          >
            <Icon name="folder" />
          </button>
          <button
            type="button"
            aria-label="Terminal"
            aria-pressed={terminal.isShown}
            className={styles.switch}
            data-at="end"
            onClick={() =>
              terminal.isShown ? terminals.hide() : terminals.show()
            }
          >
            <Icon name="terminal" />
          </button>
        </div>
        <div
          className={styles.panels}
          style={
            { "--height-terminal": `${terminalHeight.size}px` } as CSSProperties
          }
        >
          <div
            className={styles.upper}
            style={
              {
                "--width-contents": `${contentsWidth.size}px`,
                "--width-details": `${detailsWidth.size}px`,
                "--width-activity": `${activityWidth.size}px`,
              } as CSSProperties
            }
          >
            {isContentsShown && (
              <Contents
                isOfProject={project !== undefined}
                key={here.projectId}
                items={items.data}
                folders={folders.data}
                openId={openId}
                openRows={rows.open}
                onOpenRows={rows.setOpen}
                onReveal={rows.reveal}
                error={folders.error ?? (project ? null : own.error)}
                onRetry={() => {
                  void folders.refetch();
                  if (own.error) void own.refetch();
                }}
                blocked={blocked}
                onHome={goHome}
                onOpen={(id) => openItem(id, project?.id)}
                onCreate={create}
                onTask={setTask}
                onItem={doWithItem}
                onMove={move}
                onSort={sort}
                onHide={() => setContentsShown(false)}
                isNewOpen={isNewOpen}
                onNewOpen={setNewOpen}
              />
            )}
            <main className={styles.main}>
              {isContentsShown && (
                <ResizeHandle
                  label="Resize contents"
                  side="left"
                  property="--width-contents"
                  {...contentsWidth}
                />
              )}
              {place && hasDetails && isDetailsShown && (
                <ResizeHandle
                  label="Resize details"
                  side="right"
                  property="--width-details"
                  {...detailsWidth}
                />
              )}
              {isOwnHome && isActivityShown && (
                <ResizeHandle
                  label="Resize activity"
                  side="right"
                  property="--width-activity"
                  {...activityWidth}
                />
              )}
              <div className={styles.panel}>
                {!isOwnHome && (
                  <header
                    className={styles.tabs}
                    onContextMenu={(event) => {
                      // The other tabs are not what the menu is about.
                      if ((event.target as Element).closest("[data-open]"))
                        openMenu(event);
                    }}
                  >
                    <Tabs
                      tabs={places.tabs.flatMap((id) => {
                        const what = listedAt(id);
                        if (what)
                          return { id, what, title: listWords(what).many };
                        const open = itemList.find((other) => other.id === id);
                        return open
                          ? { id, what: open.kind, title: open.title }
                          : [];
                      })}
                      openId={openId}
                      onHome={goHome}
                      onOpen={(id) => openItem(id, project?.id)}
                      onClose={closeItem}
                    />
                    <span
                      className={styles.actions}
                      onMouseDownCapture={dropRepeatedClick}
                      onClickCapture={dropRepeatedClick}
                    >
                      {place && (
                        <ItemActions
                          key={place.id}
                          id={place.id}
                          writings={writings}
                          onMove={
                            hasDetails && folderList.length > 0
                              ? () =>
                                  setTask({
                                    do: "move",
                                    what: itemToMove(item),
                                  })
                              : undefined
                          }
                          onDelete={() => doWithItem("delete", item)}
                          onPresent={
                            item.kind === "document"
                              ? () => present(item.id)
                              : undefined
                          }
                          menuAt={menuAt}
                          onMenuClose={() => setMenuAt(undefined)}
                        />
                      )}
                      {project && isHome && (
                        <MoreMenu>
                          <MenuItem
                            icon={<Icon name="pencil" />}
                            name="Edit project"
                            onAction={() => setDialog("edit-project")}
                          />
                          <MenuItem
                            icon={<Icon name="trash" />}
                            name="Delete project"
                            onAction={() => setDialog("delete-project")}
                          />
                        </MoreMenu>
                      )}
                    </span>
                  </header>
                )}
                <div className={styles.content} onContextMenu={openMenu}>
                  {projects.error && (
                    <div className={styles.failure}>
                      <Banner onRetry={() => void projects.refetch()}>
                        {errorWords(projects.error)}
                      </Banner>
                    </div>
                  )}
                  {moveError && (
                    <div className={styles.failure}>
                      <Banner>{errorWords(moveError)}</Banner>
                    </div>
                  )}
                  {copying.error && (
                    <div className={styles.failure}>
                      <Banner>{errorWords(copying.error)}</Banner>
                    </div>
                  )}
                  {newScratch.error && (
                    <div className={styles.failure}>
                      <Banner onRetry={createScratch}>
                        {errorWords(newScratch.error)}
                      </Banner>
                    </div>
                  )}
                  {place && item.kind === "canvas" && (
                    <CanvasPage
                      key={place.id}
                      place={place}
                      items={itemList}
                      writings={writings}
                      onOpen={(id) => openItem(id, project?.id)}
                    />
                  )}
                  {place && item.kind !== "canvas" && (
                    <ItemPage
                      key={place.id}
                      place={place}
                      writings={writings}
                    />
                  )}
                  {listed && (
                    <AllOf
                      key={`${project?.id} ${listed}`}
                      what={listed}
                      projects={projects.data}
                      items={items.data}
                      folders={folderList}
                      now={now}
                      onOpenProject={goTo}
                      onOpenItem={(id) => openItem(id, project?.id)}
                      onCreate={create}
                    />
                  )}
                  {project && isHome && (
                    <ProjectHome
                      key={project.id}
                      project={project}
                      now={now}
                      onEdit={() => setDialog("edit-project")}
                    >
                      <ItemList
                        kinds={projectKinds}
                        items={items.data}
                        error={items.error}
                        now={now}
                        onOpen={(id) => openItem(id, project.id)}
                        onCreate={create}
                        onShowAll={showAll}
                        onRetry={() => void items.refetch()}
                      />
                    </ProjectHome>
                  )}
                  {isOwnHome && (
                    <Home
                      workspaceId={workspace.id}
                      now={now}
                      projects={projects.data && byRecent}
                      items={own.data}
                      captured={captured}
                      onCapture={setCaptured}
                      onOpen={openRecent}
                      onOpenProject={goTo}
                      onCreateProject={() => create("project")}
                    />
                  )}
                </div>
              </div>
            </main>
            {place && hasDetails && isDetailsShown && (
              <Details
                key={place.id}
                workspaceId={place.workspaceId}
                projectId={place.projectId}
                item={item}
                items={itemList}
                onOpen={(id) => openItem(id, project?.id)}
                onHide={() => setDetailsShown(false)}
              />
            )}
            {isOwnHome && isActivityShown && (
              <Activity
                workspaceId={workspace.id}
                now={now}
                projects={projects.data}
                onOpen={openRecent}
                onHide={() => setActivityShown(false)}
              />
            )}
            {terminal.isShown && (
              <ResizeHandle
                label="Resize terminal"
                side="bottom"
                property="--height-terminal"
                {...terminalHeight}
              />
            )}
          </div>
          {terminal.isShown && <TerminalPanel terminals={terminals} />}
        </div>
        {isOwnHome && (
          <div className={styles.stripe} data-side="right">
            <button
              type="button"
              aria-label="Activity"
              aria-pressed={isActivityShown}
              className={styles.switch}
              onClick={() => setActivityShown(!isActivityShown)}
            >
              <Icon name="clock" />
            </button>
          </div>
        )}
        {hasDetails && (
          <div className={styles.stripe} data-side="right">
            <button
              type="button"
              aria-label="Details"
              aria-pressed={isDetailsShown}
              className={styles.switch}
              onClick={() => setDetailsShown(!isDetailsShown)}
            >
              <Icon name="link" />
            </button>
          </div>
        )}
      </div>
      <StatusBar
        workspace={workspace}
        projects={list}
        project={project}
        items={[...(own.data ?? []), ...(ofProject.data ?? [])]}
        item={item}
        within={
          item?.kind === "scratch"
            ? [listWords("scratch").many]
            : pathTo(folderList, item?.folderId).map(({ name }) => name)
        }
        list={listed && listWords(listed).many}
        writings={writings}
        now={now}
      />
      {isPresenting && (
        <Presenting place={place} writings={writings} onEnd={endPresenting} />
      )}
      {dialog === "rename-workspace" && (
        <RenameWorkspace workspace={workspace} onClose={close} />
      )}
      {dialog === "new-project" && (
        <NewProject
          workspaceId={workspace.id}
          onCreated={({ id }) => {
            goTo(id);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "edit-project" && project && (
        <EditProject project={project} onClose={close} />
      )}
      {dialog === "delete-project" && project && (
        <DeleteProject
          project={project}
          onDeleted={() => {
            writings.drop(project.id);
            closeProject(project.id);
            close();
          }}
          onClose={close}
        />
      )}
      {newKind && (
        <NewItem
          workspaceId={workspace.id}
          projectId={project?.id ?? null}
          kind={newKind}
          folder={newIn}
          onCreated={(created) => {
            openItem(created.id, project?.id);
            close();
          }}
          onClose={close}
        />
      )}
      {task && (
        <FolderDialogs
          task={task}
          place={here}
          folders={folderList}
          onCreated={({ id, parentId }) =>
            rows.reveal(parentId ? [parentId, id] : [id])
          }
          onMove={move}
          onClose={() => setTask(undefined)}
        />
      )}
      {dialog === "rename-item" && chosen && (
        <RenameItem
          place={{ ...here, id: chosen.id }}
          item={chosen}
          writings={writings}
          onClose={close}
        />
      )}
      {dialog === "delete-item" && chosen && (
        <DeleteItem
          {...here}
          item={chosen}
          onDeleted={() => {
            writings.drop(chosen.id);
            closeItem(chosen.id);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
