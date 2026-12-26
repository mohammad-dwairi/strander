import { useEffect, useState } from "react";
import { Banner } from "../components/Banner";
import { Button, IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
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
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";

type OpenDialog =
  | "new-workspace"
  | "rename-workspace"
  | "new-project"
  | "edit-project"
  | "delete-project";

/** The window: its bars, the contents of the open workspace, and the home of the workspace or of one of its projects. */
export function Frame() {
  const workspaces = useWorkspaces();
  const [workspaceId, setWorkspaceId] = useState(lastWorkspace);
  const workspace =
    workspaces.data?.find(({ id }) => id === workspaceId) ??
    workspaces.data?.[0];
  const projects = useProjects(workspace?.id);
  const now = useNow();
  /** The id of the project on screen, or nothing for the workspace's home. */
  const [openId, setOpenId] = useState<string>();
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isContentsShown, setContentsShown] = useState(true);
  const list = projects.data ?? [];
  const project = list.find(({ id }) => id === openId);
  // Nothing is created while the list cannot be read: the core would refuse it too.
  const canCreate = projects.data !== undefined;
  const failed = [workspaces, projects].find(({ error }) => error);
  const create = () => setDialog("new-project");
  const close = () => setDialog(undefined);
  const goTo = (id?: string) => setOpenId(id);
  const openWorkspace = (id: string) => {
    setWorkspaceId(id);
    keepLastWorkspace(id);
    goTo();
    close();
  };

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
            canCreate={canCreate}
            onGoTo={goTo}
            onCreate={create}
            onHide={() => setContentsShown(false)}
          />
        )}
        <main className={styles.panel}>
          {workspace && (
            <header className={styles.tabs}>
              <span className={styles.tab}>
                <Icon name="home" />
                Home
              </span>
              <span className={styles.actions}>
                {project ? (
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
                ) : (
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
            {project && (
              <ProjectHome
                key={project.id}
                project={project}
                now={now}
                onEdit={() => setDialog("edit-project")}
              />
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
      </div>
      <StatusBar
        workspace={workspace}
        projects={list}
        project={project}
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
        <DeleteProject project={project} onDeleted={close} onClose={close} />
      )}
    </div>
  );
}
