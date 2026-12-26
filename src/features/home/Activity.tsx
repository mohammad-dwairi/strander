import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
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
}

/** What was changed last in the whole workspace, under the day it was changed on. */
export function Activity({
  workspaceId,
  now,
  projects,
  onOpen,
}: ActivityProps) {
  const { data = [], error, refetch } = useRecentItems(workspaceId);
  const today = dayOf(now);
  const changedOn = ({ item }: RecentItem) => dayOf(new Date(item.updatedAt));
  const days = [...new Set(data.map(changedOn))];
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Activity</h1>
      {error && (
        <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
      )}
      {days.map((day) => (
        <section key={day} className={styles.day}>
          <h2 className={styles.label}>{dayName(day, today)}</h2>
          <ul aria-label={dayName(day, today)} className={styles.list}>
            {data
              .filter((one) => changedOn(one) === day)
              .map((one) => (
                <li key={one.item.id}>
                  <Button className={styles.row} onPress={() => onOpen(one)}>
                    <KindIcon kind={one.item.kind} />
                    <span className={styles.name}>{one.item.title}</span>
                    <span className={styles.place}>
                      {placeOf(one, projects)}
                    </span>
                    <span className={styles.when}>
                      {timeWords(one.item.updatedAt)}
                    </span>
                  </Button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** The time alone, because the day stands above it. */
const timeWords = (moment: string) => momentWords(moment, new Date(moment));
