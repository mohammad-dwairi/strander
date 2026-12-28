import { useState } from "react";
import { Button } from "react-aria-components";
import { Banner, ContextMenu, Icon, MenuItem } from "../../components/controls";
import type { Pin } from "../../ipc/types/pin";
import type { PinsOfPlace } from "../../ipc/types/pins-of-place";
import type { Project } from "../../ipc/types/project";
import { usePins, useSetPin } from "../../records/pin";
import { errorWords } from "../../records/words";
import { usePlaceOf } from "../../records/workspace";
import { PinItems } from "./pin-items";
import { PinnedIcon } from "./pinned-icon";
import styles from "./pins.module.css";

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
