import { useEffect, useState } from "react";
import { Banner } from "../components/Banner";
import { Button, IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { DeleteProject } from "../features/projects/DeleteProject";
import { EditProject, NewProject } from "../features/projects/ProjectForm";
import { ProjectView } from "../features/projects/ProjectView";
import { useProjects } from "../features/projects/queries";
import { Today } from "../features/projects/Today";
import { errorWords } from "../features/projects/words";
import { Contents } from "./Contents";
import styles from "./Frame.module.css";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";

type OpenDialog = "new" | "edit" | "delete";

/** The window: its bars, the contents, and Home or one project in the middle. */
export function Frame() {
  const { data: projects, error, refetch } = useProjects();
  const now = useNow();
  /** The id of the project on screen, or nothing for Home. */
  const [openId, setOpenId] = useState<string>();
  const [dialog, setDialog] = useState<OpenDialog>();
  const [isContentsShown, setContentsShown] = useState(true);
  const list = projects ?? [];
  const project = list.find(({ id }) => id === openId);
  // Nothing is created while the list cannot be read: the core would refuse it too.
  const canCreate = projects !== undefined;
  const create = () => setDialog("new");
  const close = () => setDialog(undefined);
  const goTo = (id?: string) => setOpenId(id);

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
      if (canCreate) setDialog((open) => open ?? "new");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canCreate]);

  return (
    <div className={styles.window}>
      <TitleBar
        projects={list}
        project={project}
        canCreate={canCreate}
        onGoTo={goTo}
        onCreate={create}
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
            projects={list}
            openId={project?.id}
            canCreate={canCreate}
            onGoTo={goTo}
            onCreate={create}
            onHide={() => setContentsShown(false)}
          />
        )}
        <main className={styles.panel}>
          <header className={styles.tabs}>
            <span className={styles.tab}>
              <Icon name={project ? "goal" : "home"} />
              {project ? "Goal" : "Today"}
            </span>
            <span className={styles.actions}>
              {project ? (
                <>
                  <IconButton
                    icon="pencil"
                    label="Edit project"
                    onPress={() => setDialog("edit")}
                  />
                  <IconButton
                    icon="trash"
                    label="Delete project"
                    onPress={() => setDialog("delete")}
                  />
                </>
              ) : (
                <Button icon="plus" onPress={create} isDisabled={!canCreate}>
                  New project
                </Button>
              )}
            </span>
          </header>
          <div className={styles.content}>
            {error && (
              <div className={styles.failure}>
                <Banner onRetry={() => void refetch()}>
                  {errorWords(error)}
                </Banner>
              </div>
            )}
            {project ? (
              <ProjectView
                key={project.id}
                project={project}
                now={now}
                onEdit={() => setDialog("edit")}
              />
            ) : (
              projects && (
                <Today
                  projects={projects}
                  now={now}
                  onOpen={goTo}
                  onCreate={create}
                />
              )
            )}
          </div>
        </main>
      </div>
      <StatusBar projects={list} project={project} now={now} />
      {dialog === "new" && (
        <NewProject
          onCreated={({ id }) => {
            goTo(id);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "edit" && project && (
        <EditProject project={project} onClose={close} />
      )}
      {dialog === "delete" && project && (
        <DeleteProject project={project} onDeleted={close} onClose={close} />
      )}
    </div>
  );
}
