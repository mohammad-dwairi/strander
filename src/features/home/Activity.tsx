import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import type { Project } from "../../ipc/types/Project";
import type { RecentItem } from "../../ipc/types/RecentItem";
import { KindIcon } from "../items/KindIcon";
import { errorWords, momentWords } from "../words";
import styles from "./Activity.module.css";
import { dayName, dayOf } from "./days";
import { placeOf } from "./placeOf";
import { useRecentItems } from "./queries";

export interface ActivityProps {
  readonly workspaceId: string;
  readonly now: Date;
  readonly projects?: readonly Project[];
  readonly onOpen: (item: RecentItem) => void;
  readonly onHide: () => void;
}

/** What was changed last in the whole workspace, under the day it was changed on. */
export function Activity({
  workspaceId,
  now,
  projects,
  onOpen,
  onHide,
}: ActivityProps) {
  const { data, error, refetch } = useRecentItems(workspaceId);
  const today = dayOf(now);
  const changedOn = ({ item }: RecentItem) => dayOf(new Date(item.updatedAt));
  const days = [...new Set(data?.map(changedOn))];
  return (
    <section aria-label="Activity" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Activity</h2>
        <IconButton icon="minus" label="Hide activity" onPress={onHide} />
      </header>
      <div className={styles.content}>
        {data?.length === 0 && (
          <p className={styles.nothing}>What you change will be listed here.</p>
        )}
        {error && (
          <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
        )}
        {days.map((day) => (
          <section key={day} className={styles.day}>
            <h3 className={styles.label}>{dayName(day, today)}</h3>
            <ul aria-label={dayName(day, today)} className={styles.list}>
              {data!
                .filter((one) => changedOn(one) === day)
                .map((one) => (
                  <li key={one.item.id}>
                    <Button className={styles.row} onPress={() => onOpen(one)}>
                      <KindIcon kind={one.item.kind} />
                      <span className={styles.words}>
                        <span className={styles.name}>{one.item.title}</span>
                        <span className={styles.place}>
                          {[
                            timeWords(one.item.updatedAt),
                            placeOf(one, projects),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

/** The time alone, because the day stands above it. */
const timeWords = (moment: string) => momentWords(moment, new Date(moment));
