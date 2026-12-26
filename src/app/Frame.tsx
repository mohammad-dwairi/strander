import { useEffect, useState } from "react";
import { Banner } from "../components/Banner";
import { Button, IconButton } from "../components/Button";
import { dropRepeatedClick } from "../components/dropRepeatedClick";
import { Icon } from "../components/Icon";
import { DeleteItem } from "../features/items/DeleteItem";
import { Details } from "../features/items/Details";
import { ItemActions } from "../features/items/ItemActions";
import { ItemList } from "../features/items/ItemList";
import { ItemPage } from "../features/items/ItemPage";
import { NewItem } from "../features/items/NewItem";
import { useCreateWritings, useItems } from "../features/items/queries";
import { DeleteProject } from "../features/projects/DeleteProject";
import { EditProject, NewProject } from "../features/projects/ProjectForm";
import { ProjectHome } from "../features/projects/ProjectHome";
import { useProjects } from "../features/projects/queries";
import { errorWords } from "../features/words";
import { useWorkspaces } from "../features/workspaces/queries";
import {
  FirstWorkspace,
  NewWorkspace,
  RenameWorkspace,
} from "../features/workspaces/WorkspaceForm";
import { WorkspaceHome } from "../features/workspaces/WorkspaceHome";
import { Contents } from "./Contents";
import styles from "./Frame.module.css";
import { keepLastWorkspace, lastWorkspace } from "./lastWorkspace";
import { StatusBar } from "./StatusBar";
import { Tabs } from "./Tabs";
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";
import { usePlaces } from "./usePlaces";

type OpenDialog =
  | "new-workspace"
  | "rename-workspace"
  | "new-project"
  | "edit-project"
  | "delete-project"
  | "new-plan"
  | "new-note"
  | "delete-item";

/**
 * The window: its bars, the contents of the open workspace, and the home of the workspace or of one of its projects, or
 * an item with its details.
 */
export function Frame() {
  const workspaces = useWorkspaces();
  const [workspaceId, setWorkspaceId] = useState(lastWorkspace);
  const workspace =
    workspaces.data?.find(({ id }) => id === workspaceId) ??
    workspaces.data?.[0];
  const projects = useProjects(workspace?.id);
  const now = useNow();
  const places = usePlaces();
  const writings = useCreateWritings();
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isContentsShown, setContentsShown] = useState(true);
  // Beside the contents, a narrow window would leave little of the item.
  const [isDetailsShown, setDetailsShown] = useState(
    () => window.innerWidth >= 1180,
  );
  const list = projects.data ?? [];
  const project = list.find(({ id }) => id === places.projectId);
  const items = useItems(workspace?.id, project?.id);
  const itemList = items.data ?? [];
  const item = itemList.find(({ id }) => id === places.itemId);
  const place = workspace &&
    project &&
    item && { workspaceId: workspace.id, projectId: project.id, id: item.id };
  // Nothing is created while the list cannot be read: the core would refuse it too.
  const canCreate = projects.data !== undefined;
  const failed = [workspaces, projects].find(({ error }) => error);
  const create = () => setDialog("new-project");
  const close = () => setDialog(undefined);
  // What is written is saved, and ends, wherever the person goes.
  const goTo = (id?: string) => {
    writings.end();
    places.goTo(id);
  };
  const openItem = (id: string) => {
    writings.end();
    places.openItem(id);
  };
  const closeItem = (id: string) => {
    writings.end();
    places.closeItem(id);
  };
  const openWorkspace = (id: string) => {
    setWorkspaceId(id);
    keepLastWorkspace(id);
    goTo();
    close();
  };

  // The app can quit without a word to the page, so what is typed is saved when the person turns to something else.
  useEffect(() => {
    window.addEventListener("blur", writings.saveAll);
    window.addEventListener("pagehide", writings.saveAll);
    return () => {
      window.removeEventListener("blur", writings.saveAll);
      window.removeEventListener("pagehide", writings.saveAll);
    };
  }, [writings]);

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
        workspaces={workspaces.data ?? []}
        workspace={workspace}
        projects={list}
        project={project}
        canCreate={canCreate}
        onOpenWorkspace={openWorkspace}
        onCreateWorkspace={() => setDialog("new-workspace")}
        onGoTo={goTo}
        onCreate={create}
      />
      <div className={styles.middle}>
        <div className={styles.stripe}>
          {workspace && (
            <button
              type="button"
              aria-label="Contents"
              aria-pressed={isContentsShown}
              className={styles.switch}
              onClick={() => setContentsShown(!isContentsShown)}
            >
              <Icon name="folder" />
            </button>
          )}
        </div>
        {workspace && isContentsShown && (
          <Contents
            projects={list}
            openId={project?.id}
            items={itemList}
            itemId={item?.id}
            canCreate={canCreate}
            onGoTo={goTo}
            onOpenItem={openItem}
            onCreate={create}
            onCreateItem={
              project && items.data
                ? (kind) => setDialog(`new-${kind}`)
                : undefined
            }
            onHide={() => setContentsShown(false)}
          />
        )}
        <main className={styles.panel}>
          {workspace && (
            <header className={styles.tabs}>
              <Tabs
                items={places.tabs.flatMap(
                  (tab) => itemList.find(({ id }) => id === tab) ?? [],
                )}
                openId={item?.id}
                onHome={() => goTo(project?.id)}
                onOpen={openItem}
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
                    writings={writings}
                    onDelete={() => setDialog("delete-item")}
                  />
                )}
                {project && !item && (
                  <>
                    <IconButton
                      icon="pencil"
                      label="Edit project"
                      onPress={() => setDialog("edit-project")}
                    />
                    <IconButton
                      icon="trash"
                      label="Delete project"
                      onPress={() => setDialog("delete-project")}
                    />
                  </>
                )}
                {!project && (
                  <>
                    <IconButton
                      icon="pencil"
                      label="Rename workspace"
                      onPress={() => setDialog("rename-workspace")}
                    />
                    <Button
                      icon="plus"
                      onPress={create}
                      isDisabled={!canCreate}
                    >
                      New project
                    </Button>
                  </>
                )}
              </span>
            </header>
          )}
          <div className={styles.content}>
            {failed?.error && (
              <div className={styles.failure}>
                <Banner onRetry={() => void failed.refetch()}>
                  {errorWords(failed.error)}
                </Banner>
              </div>
            )}
            {workspaces.data?.length === 0 && (
              <FirstWorkspace onCreated={({ id }) => openWorkspace(id)} />
            )}
            {place && (
              <ItemPage key={place.id} place={place} writings={writings} />
            )}
            {project && !item && (
              <ProjectHome
                key={project.id}
                project={project}
                now={now}
                onEdit={() => setDialog("edit-project")}
              >
                <ItemList
                  items={items.data}
                  error={items.error}
                  now={now}
                  onOpen={openItem}
                  onCreate={(kind) => setDialog(`new-${kind}`)}
                  onRetry={() => void items.refetch()}
                />
              </ProjectHome>
            )}
            {workspace && !project && (
              <WorkspaceHome
                key={workspace.id}
                workspace={workspace}
                projects={projects.data}
                now={now}
                onOpen={goTo}
                onCreate={create}
              />
            )}
          </div>
        </main>
        {place && item && isDetailsShown && (
          <Details
            key={place.id}
            workspaceId={place.workspaceId}
            projectId={place.projectId}
            item={item}
            items={itemList}
            onOpen={openItem}
            onHide={() => setDetailsShown(false)}
          />
        )}
        {place && (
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
        items={itemList}
        item={item}
        writings={writings}
        now={now}
      />
      {dialog === "new-workspace" && (
        <NewWorkspace
          onCreated={({ id }) => openWorkspace(id)}
          onClose={close}
        />
      )}
      {dialog === "rename-workspace" && workspace && (
        <RenameWorkspace workspace={workspace} onClose={close} />
      )}
      {dialog === "new-project" && workspace && (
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
      {(dialog === "new-plan" || dialog === "new-note") && project && (
        <NewItem
          workspaceId={project.workspaceId}
          projectId={project.id}
          kind={dialog === "new-plan" ? "plan" : "note"}
          onCreated={(created) => {
            openItem(created.id);
            writings.start(project.workspaceId, created);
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
