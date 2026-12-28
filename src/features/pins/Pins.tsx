import { useState } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ContextMenu, MenuItem } from "../../components/Menu";
import type { Pin } from "../../ipc/types/Pin";
import type { PinsOfPlace } from "../../ipc/types/PinsOfPlace";
import type { Project } from "../../ipc/types/Project";
import { usePlaceOf } from "../home/usePlaceOf";
import { KindIcon } from "../items/KindIcon";
import { TrackerIcon } from "../trackers/Marks";
import { errorWords } from "../words";
import { PinItems } from "./PinItems";
import styles from "./Pins.module.css";
import { usePins, useSetPin } from "./queries";

export interface PinsProps extends PinsOfPlace {
  /** On Home, the projects that name where each is, or nothing until they are read. */
  readonly projects?: readonly Project[];
  readonly onOpen: (pin: Pin) => void;
}

/** What the person pinned to a home page, that of a project or Home without one. Nothing is drawn where there is none. */
export function Pins({ workspaceId, projectId, projects, onOpen }: PinsProps) {
  const {
    data: pins = [],
    error,
    refetch,
  } = usePins({ workspaceId, projectId });
  const placeOf = usePlaceOf(workspaceId, projects);
  const set = useSetPin();
  const [menu, setMenu] = useState<{ pin: Pin; x: number; y: number }>();
  const page = projectId ? "project" : "home";
  if (error)
    return <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>;
  if (pins.length === 0) return null;
  return (
    <section aria-label="Pinned">
      <h2 className={styles.label}>
        <Icon name="pin" />
        Pinned
      </h2>
      <ul aria-label="Pinned" className={styles.pins}>
        {pins.map((pin) => (
          <li
            key={pin.id}
            onContextMenu={(event) => {
              event.preventDefault();
              setMenu({ pin, x: event.clientX, y: event.clientY });
            }}
          >
            <Button className={styles.pin} onPress={() => onOpen(pin)}>
              <PinnedIcon pin={pin} />
              <span className={styles.words}>
                <span className={styles.title}>{pin.title}</span>
                {!projectId && (
                  <span className={styles.place}>{placeOf(pin)}</span>
                )}
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {set.error && <Banner>{errorWords(set.error)}</Banner>}
      {menu && (
        <ContextMenu
          label={`Actions for ${menu.pin.title}`}
          at={menu}
          onClose={() => setMenu(undefined)}
        >
          <MenuItem
            icon={<PinnedIcon pin={menu.pin} />}
            name="Open"
            onAction={() => onOpen(menu.pin)}
          />
          <PinItems
            pages={[page]}
            isPinned={() => true}
            onPin={(page, isPinned) =>
              set.mutate({
                workspaceId,
                projectId: menu.pin.projectId,
                id: menu.pin.id,
                page,
                isPinned,
              })
            }
          />
        </ContextMenu>
      )}
    </section>
  );
}

function PinnedIcon({ pin: { kind } }: { readonly pin: Pin }) {
  return kind === "tracker" ? <TrackerIcon /> : <KindIcon kind={kind} />;
}
