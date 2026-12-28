import { Button } from "react-aria-components";
import { Banner } from "../../components/controls";
import type { ItemSummary } from "../../ipc/types/item-summary";
import type { Pin } from "../../ipc/types/pin";
import type { Project } from "../../ipc/types/project";
import type { RecentItem } from "../../ipc/types/recent-item";
import type { Workspace } from "../../ipc/types/workspace";
import { Mark } from "../../records/project";
import { dayOf, useRecentItems, useReminders } from "../../records/reminder";
import { dayWords, errorWords } from "../../records/words";
import { usePlaceOf } from "../../records/workspace";
import { Announcements } from "../announcements";
import { Pins } from "../pins";
import { Capture, type Captured } from "./capture";
import styles from "./home.module.css";
import { ProjectList } from "./project-list";
import { Reminders, shownOn, type Sought } from "./reminders";

/** How many items the person can go on with from here. */
const MOST = 3;

export interface HomeProps {
  readonly workspace: Workspace;
  readonly now: Date;
  /** The projects, the one that was open last first, or nothing until they are read. */
  readonly projects?: readonly Project[];
  /** What is in no project, or nothing until it is read. */
  readonly items?: readonly ItemSummary[];
  readonly captured: Captured;
  readonly onCapture: (captured: Captured) => void;
  /** The reminder that the person came for. */
  readonly sought?: Sought;
  readonly onFound: () => void;
  readonly onOpen: (item: RecentItem) => void;
  readonly onOpenPin: (pin: Pin) => void;
  readonly onOpenProject: (id: string) => void;
  /** Opens a project in another window. */
  readonly onOpenProjectWindow: (id: string) => void;
  readonly onCreateProject: () => void;
}

/**
 * The home page of a workspace: what is announced and pinned there, what the person worked on last, and the projects.
 * Personal is the one that a person starts the day with: it has the day in place of its name, a line to write down what
 * comes to mind, and what they have to think of today. What has nothing to show is not there.
 */
export function Home({
  workspace,
  now,
  projects,
  items,
  captured,
  onCapture,
  sought,
  onFound,
  onOpen,
  onOpenPin,
  onOpenProject,
  onOpenProjectWindow,
  onCreateProject,
}: HomeProps) {
  const { id: workspaceId, name, isPersonal } = workspace;
  const reminders = useReminders(isPersonal ? workspaceId : undefined);
  const recent = useRecentItems(workspaceId);
  const placeOf = usePlaceOf(workspaceId, projects);
  const today = dayOf(now);
  const shown = shownOn(today, reminders.data ?? []);
  // The sidebar has the scratches, which are seldom gone on with.
  const last = (recent.data ?? [])
    .filter(({ item }) => item.kind !== "scratch")
    .slice(0, MOST);
  const isNew =
    recent.data?.length === 0 &&
    (!isPersonal || reminders.data?.length === 0) &&
    projects?.length === 0;
  return (
    <div className={styles.page}>
      {isPersonal ? (
        <h1 className={styles.title}>{dayWords(now)}</h1>
      ) : (
        <>
          <header className={styles.header}>
            <Mark name={name} size="large" />
            <h1 className={`selectable ${styles.title}`}>{name}</h1>
          </header>
          <div className={styles.announcements}>
            <Announcements
              workspaceId={workspaceId}
              projectId={null}
              now={now}
            />
          </div>
        </>
      )}
      <div className={styles.pins}>
        <Pins
          workspaceId={workspaceId}
          projectId={null}
          projects={projects}
          onOpen={onOpenPin}
        />
      </div>
      {isPersonal && (
        <Capture
          workspaceId={workspaceId}
          today={today}
          items={items}
          captured={captured}
          onCapture={onCapture}
        />
      )}
      {isNew && (
        <p className={styles.start}>
          {isPersonal
            ? "This is Personal, your own workspace. What you need to do today and what you worked on last will be here."
            : `Nothing is in ${name} yet. What you worked on last will be here.`}{" "}
          <Button className={styles.link} onPress={onCreateProject}>
            Create your first project
          </Button>
        </p>
      )}
      {reminders.error && (
        <Banner onRetry={() => void reminders.refetch()}>
          {errorWords(reminders.error)}
        </Banner>
      )}
      {shown.length > 0 && (
        <Reminders
          workspaceId={workspaceId}
          reminders={shown}
          today={today}
          sought={sought}
          onFound={onFound}
        />
      )}
      {recent.error && (
        <Banner onRetry={() => void recent.refetch()}>
          {errorWords(recent.error)}
        </Banner>
      )}
      {last.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.label}>Continue</h2>
          <ul aria-label="Continue" className={styles.list}>
            {last.map((one) => (
              <li key={one.item.id}>
                <Button className={styles.row} onPress={() => onOpen(one)}>
                  <span className={styles.name}>{one.item.title}</span>
                  <span className={styles.place}>{placeOf(one)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {projects && !isNew && (
        <ProjectList
          projects={projects}
          onOpen={onOpenProject}
          onOpenWindow={onOpenProjectWindow}
          onCreate={onCreateProject}
        />
      )}
    </div>
  );
}
