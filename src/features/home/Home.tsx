import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Project } from "../../ipc/types/Project";
import type { RecentItem } from "../../ipc/types/RecentItem";
import { dayWords, errorWords } from "../words";
import { Capture, type Captured } from "./Capture";
import { dayOf } from "./days";
import styles from "./Home.module.css";
import { placeOf } from "./placeOf";
import { useRecentItems, useReminders } from "./queries";
import { Reminders, shownOn } from "./Reminders";

/** How many items the person can go on with from here. */
const MOST = 3;

export interface HomeProps {
  readonly workspaceId: string;
  readonly now: Date;
  /** What the workspace has, or nothing until it is read. */
  readonly projects?: readonly Project[];
  readonly items?: readonly ItemSummary[];
  readonly captured: Captured;
  readonly onCapture: (captured: Captured) => void;
  readonly onOpen: (item: RecentItem) => void;
  readonly onShowActivity: () => void;
  readonly onShowProjects: () => void;
  readonly onCreateProject: () => void;
}

/**
 * The page that a person starts the day with: the day, a line to write down what comes to mind, what they have to think
 * of today, and what they worked on last. What has nothing to show is not there.
 */
export function Home({
  workspaceId,
  now,
  projects,
  items,
  captured,
  onCapture,
  onOpen,
  onShowActivity,
  onShowProjects,
  onCreateProject,
}: HomeProps) {
  const recent = useRecentItems(workspaceId);
  const reminders = useReminders(workspaceId);
  const today = dayOf(now);
  const shown = shownOn(today, reminders.data ?? []);
  // The sidebar has the scratches, which are seldom gone on with.
  const last = (recent.data ?? [])
    .filter(({ item }) => item.kind !== "scratch")
    .slice(0, MOST);
  const hasActivity = !!recent.data?.length;
  const hasProjects = !!projects?.length;
  const isNew =
    recent.data?.length === 0 &&
    reminders.data?.length === 0 &&
    projects?.length === 0;
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{dayWords(now)}</h1>
      <Capture
        workspaceId={workspaceId}
        today={today}
        items={items}
        captured={captured}
        onCapture={onCapture}
      />
      {isNew && (
        <p className={styles.start}>
          What you need to do today and what you worked on last will be here.{" "}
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
        <Reminders workspaceId={workspaceId} reminders={shown} today={today} />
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
                  <span className={styles.place}>{placeOf(one, projects)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(hasActivity || hasProjects) && (
        <nav aria-label="More" className={styles.more}>
          {hasActivity && (
            <Button className={styles.quiet} onPress={onShowActivity}>
              Activity
            </Button>
          )}
          {hasProjects && (
            <Button className={styles.quiet} onPress={onShowProjects}>
              Projects
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
