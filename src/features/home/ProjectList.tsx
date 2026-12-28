import { useState } from "react";
import {
  ListBox,
  ListBoxItem,
  ListLayout,
  Virtualizer,
} from "react-aria-components";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { ContextMenu, MenuItem } from "../../components/Menu";
import type { Project } from "../../ipc/types/Project";
import { Mark } from "../Mark";
import styles from "./Home.module.css";
import own from "./ProjectList.module.css";

export interface ProjectListProps {
  /** All of them, the one that was open last first. */
  readonly projects: readonly Project[];
  readonly onOpen: (id: string) => void;
  /** Opens a project in another window. */
  readonly onOpenWindow: (id: string) => void;
  readonly onCreate: () => void;
}

const ROW_HEIGHT = 40;
/** A part of a row at the end shows that there are more. */
const MOST_ROWS = 5.5;

/** Every project, in a list that scrolls by itself, so that the page stays as short with hundreds of them. */
export function ProjectList({
  projects,
  onOpen,
  onOpenWindow,
  onCreate,
}: ProjectListProps) {
  /** The project whose menu is open, and where. */
  const [menu, setMenu] = useState<{
    readonly id: string;
    readonly at: { readonly x: number; readonly y: number };
  }>();
  const ofMenu = projects.find(({ id }) => id === menu?.id);
  return (
    <section
      className={styles.section}
      onContextMenu={(event) => {
        const row = (event.target as Element).closest<HTMLElement>(
          "[role=option]",
        );
        const id = row?.dataset.key;
        if (!id) return;
        event.preventDefault();
        setMenu({ id, at: { x: event.clientX, y: event.clientY } });
      }}
    >
      <header className={own.header}>
        <h2 className={styles.label}>Projects</h2>
        <IconButton icon="plus" label="New project" onPress={onCreate} />
      </header>
      {projects.length > 0 && (
        <Virtualizer
          layout={ListLayout}
          layoutOptions={{ rowHeight: ROW_HEIGHT }}
        >
          <ListBox
            aria-label="Projects"
            items={projects}
            className={own.list}
            style={{
              height: Math.min(projects.length, MOST_ROWS) * ROW_HEIGHT,
            }}
            onAction={(id) => onOpen(String(id))}
          >
            {({ colour, details: { name } }) => (
              <ListBoxItem textValue={name} className={own.row}>
                <Mark name={name} colour={colour} size="medium" />
                <span className={styles.name}>{name}</span>
              </ListBoxItem>
            )}
          </ListBox>
        </Virtualizer>
      )}
      {menu && ofMenu && (
        <ContextMenu
          label={`Actions for ${ofMenu.details.name}`}
          at={menu.at}
          onClose={() => setMenu(undefined)}
        >
          <MenuItem
            icon={<Icon name="open" />}
            name="Open in new window"
            onAction={() => onOpenWindow(menu.id)}
          />
        </ContextMenu>
      )}
    </section>
  );
}
