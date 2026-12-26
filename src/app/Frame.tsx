import { useEffect, useState } from "react";
import { v7 as newId } from "uuid";
import { Banner } from "../components/Banner";
import { dropRepeatedClick } from "../components/dropRepeatedClick";
import { Icon } from "../components/Icon";
import { MenuItem, MoreMenu } from "../components/Menu";
import { DeleteItem } from "../features/items/DeleteItem";
import { Details } from "../features/items/Details";
import { ItemActions } from "../features/items/ItemActions";
import { ItemList } from "../features/items/ItemList";
import { ItemPage } from "../features/items/ItemPage";
import { NewItem } from "../features/items/NewItem";
import { emptyDetails, nextScratchName } from "../features/items/draft";
import { projectKinds, workspaceKinds } from "../features/items/kindWords";
import { useCreateItem, useItems } from "../features/items/queries";
import type { Writings } from "../features/items/writings";
import { DeleteProject } from "../features/projects/DeleteProject";
import { EditProject, NewProject } from "../features/projects/ProjectForm";
import { ProjectHome } from "../features/projects/ProjectHome";
import { useProjects } from "../features/projects/queries";
import { errorWords } from "../features/words";
import { RenameWorkspace } from "../features/workspaces/WorkspaceForm";
import { WorkspaceHome } from "../features/workspaces/WorkspaceHome";
import type { Workspace } from "../ipc/types/Workspace";
import { AllOf } from "./AllOf";
import { Contents } from "./Contents";
import styles from "./Frame.module.css";
import { type Listed, listedAt, listId, listWords } from "./lists";
import {
  keepRecentProject,
  recentFirst,
  recentProjects,
} from "./recentProjects";
import { StatusBar } from "./StatusBar";
import { Tabs } from "./Tabs";
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";
import { usePlaces } from "./usePlaces";

type OpenDialog =
  | "rename-workspace"
  | "new-project"
  | "edit-project"
  | "delete-project"
  | "new-plan"
  | "new-note"
  | "delete-item";

export interface FrameProps {
  readonly workspace: Workspace;
  readonly writings: Writings;
  /** Goes back to the choice of a workspace. */
  readonly onLeave: () => void;
}

/** How many projects the landing page and the title bar offer. All of them are on a page of their own. */
const RECENT = 6;

/**
 * An open workspace: the bars, the contents of what is open in it, and the home of the workspace or of one of its
 * projects, a page with all of a kind, or an item with its details.
 */
export function Frame({ workspace, writings, onLeave }: FrameProps) {
  const projects = useProjects(workspace.id);
  const now = useNow();
  const places = usePlaces();
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isContentsShown, setContentsShown] = useState(true);
  // Beside the contents, a narrow window would leave little of the item.
  const [isDetailsShown, setDetailsShown] = useState(
    () => window.innerWidth >= 1180,
  );
  const [recent, setRecent] = useState(() => recentProjects(workspace.id));
  const list = projects.data ?? [];
  const recentList = recentFirst(list, recent).slice(0, RECENT);
  const project = list.find(({ id }) => id === places.projectId);
  const ofProject = useItems(workspace.id, project?.id);
  const own = useItems(workspace.id, null);
  const items = project ? ofProject : own;
  const itemList = items.data ?? [];
  const listed = listedAt(places.itemId);
  const isHome = !listed && !itemList.some(({ id }) => id === places.itemId);
  const item = itemList.find(({ id }) => id === places.itemId);
  const place = item && {
    workspaceId: workspace.id,
    projectId: project?.id ?? null,
    id: item.id,
  };
  const openId = item?.id ?? (listed && listId(listed));
  const hasDetails = item && item.kind !== "scratch";
  // Nothing is created while the list it goes into cannot be read: the core would refuse it too.
  const canCreate = projects.data !== undefined;
  const newScratch = useCreateItem();
  const close = () => setDialog(undefined);
  // What is written is saved, and ends, wherever the person goes.
  const goTo = (id?: string) => {
    writings.end();
    if (id) setRecent(keepRecentProject(workspace.id, recent, id));
    places.goTo(id);
  };
  /** Goes to an item, or to the page with all of a kind. */
  const openItem = (id: string, projectId?: string) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === openId) return;
    writings.end();
    places.openItem(id, projectId);
  };
  const closeItem = (id: string) => {
    writings.end();
    places.closeItem(id);
  };
  const createScratch = () => {
    if (newScratch.isPending) return;
    newScratch.mutate(
      {
        workspaceId: workspace.id,
        projectId: null,
        id: newId(),
        details: emptyDetails(nextScratchName(own.data ?? []), "scratch"),
      },
      { onSuccess: ({ id }) => openItem(id) },
    );
  };
  const create = (what: Listed) =>
    what === "scratch" ? createScratch() : setDialog(`new-${what}`);
  const showAll = (what: Listed) =>
    openItem(listId(what), what === "project" ? undefined : project?.id);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isNew =
        event.key.toLowerCase() === "n" &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey;
      if (!isNew) return;
      event.preventDefault();
      // A dialog that is open stays: what is typed in it would be lost.
      if (canCreate) setDialog((open) => open ?? "new-project");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canCreate]);

  return (
    <div className={styles.window}>
      <TitleBar
        workspace={workspace}
        projects={recentList}
        project={project}
        onGoTo={goTo}
        onShowAll={() => showAll("project")}
      />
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
        </div>
        {isContentsShown && (
          <Contents
            isOfProject={project !== undefined}
            items={itemList}
            openId={openId}
            blocked={[
              ...(items.data ? [] : (["plan", "note"] as const)),
              ...(own.data ? [] : (["scratch"] as const)),
              ...(canCreate ? [] : (["project"] as const)),
            ]}
            onHome={() => goTo(project?.id)}
            onOpen={(id) => openItem(id, project?.id)}
            onCreate={create}
            onHide={() => setContentsShown(false)}
          />
        )}
        <main className={styles.panel}>
          <header className={styles.tabs}>
            <Tabs
              tabs={places.tabs.flatMap((id) => {
                const what = listedAt(id);
                if (what) return { id, what, title: listWords(what).many };
                const open = itemList.find((other) => other.id === id);
                return open ? { id, what: open.kind, title: open.title } : [];
              })}
              openId={openId}
              onHome={() => goTo(project?.id)}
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
                  place={place}
                  isScratch={!hasDetails}
                  writings={writings}
                  onDelete={() => setDialog("delete-item")}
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
              {!project && isHome && (
                <MoreMenu>
                  <MenuItem
                    icon={<Icon name="pencil" />}
                    name="Rename workspace"
                    onAction={() => setDialog("rename-workspace")}
                  />
                  <MenuItem
                    icon={<Icon name="switch" />}
                    name="Switch workspace"
                    onAction={onLeave}
                  />
                </MoreMenu>
              )}
            </span>
          </header>
          <div className={styles.content}>
            {projects.error && (
              <div className={styles.failure}>
                <Banner onRetry={() => void projects.refetch()}>
                  {errorWords(projects.error)}
                </Banner>
              </div>
            )}
            {newScratch.error && (
              <div className={styles.failure}>
                <Banner onRetry={createScratch}>
                  {errorWords(newScratch.error)}
                </Banner>
              </div>
            )}
            {place && (
              <ItemPage key={place.id} place={place} writings={writings} />
            )}
            {listed && (
              <AllOf
                key={`${project?.id} ${listed}`}
                what={listed}
                projects={projects.data}
                items={items.data}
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
            {!project && isHome && (
              <WorkspaceHome
                workspace={workspace}
                projects={projects.data && recentList}
                count={list.length}
                now={now}
                onOpen={goTo}
                onShowAll={() => showAll("project")}
                onCreateScratch={own.data && createScratch}
                onCreateNote={own.data && (() => create("note"))}
                onCreateProject={
                  canCreate ? () => create("project") : undefined
                }
              >
                <ItemList
                  kinds={workspaceKinds}
                  items={own.data}
                  error={own.error}
                  now={now}
                  onOpen={(id) => openItem(id)}
                  onShowAll={showAll}
                  onRetry={() => void own.refetch()}
                />
              </WorkspaceHome>
            )}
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
        list={listed && listWords(listed).many}
        writings={writings}
        now={now}
      />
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
            goTo();
            close();
          }}
          onClose={close}
        />
      )}
      {(dialog === "new-plan" || dialog === "new-note") && (
        <NewItem
          workspaceId={workspace.id}
          projectId={project?.id ?? null}
          kind={dialog === "new-plan" ? "plan" : "note"}
          onCreated={(created) => {
            openItem(created.id, project?.id);
            writings.start(workspace.id, created);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "delete-item" && place && item && (
        <DeleteItem
          workspaceId={place.workspaceId}
          projectId={place.projectId}
          item={item}
          onDeleted={() => {
            writings.drop(item.id);
            closeItem(item.id);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
