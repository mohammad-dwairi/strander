import {
  ListBox,
  ListBoxItem,
  ListLayout,
  Virtualizer,
} from "react-aria-components";
import { IconButton } from "../../components/Button";
import type { Project } from "../../ipc/types/Project";
import { Mark } from "../Mark";
import styles from "./Home.module.css";
import own from "./ProjectList.module.css";

export interface ProjectListProps {
  /** All of them, the one that was open last first. */
  readonly projects: readonly Project[];
  readonly onOpen: (id: string) => void;
  readonly onCreate: () => void;
}

const ROW_HEIGHT = 40;
/** A part of a row at the end shows that there are more. */
const MOST_ROWS = 5.5;

/** Every project, in a list that scrolls by itself, so that the page stays as short with hundreds of them. */
export function ProjectList({ projects, onOpen, onCreate }: ProjectListProps) {
  return (
    <section className={styles.section}>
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
    </section>
  );
}
