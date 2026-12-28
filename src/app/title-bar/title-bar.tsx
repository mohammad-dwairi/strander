import type { ReactNode } from "react";
import type { Project } from "../../ipc/types/project";
import styles from "./title-bar.module.css";
import { WindowControls } from "./window-controls";

export interface TitleBarProps {
  /** The colour of the project on screen, which the bar glows in. */
  readonly project?: Project;
  /** What the bar has in an open workspace. Before one is read it is empty. */
  readonly children?: ReactNode;
  /** The tabs of the open projects, in a row of their own under it. */
  readonly tabs?: ReactNode;
}

/**
 * The bar across the top, under the Mac's window controls. A press on what carries Tauri's drag-region attribute drags
 * the window, so no control carries it.
 */
export function TitleBar({ project, children, tabs }: TitleBarProps) {
  return (
    <header data-glow={project?.colour ?? "home"} className={styles.top}>
      <div data-tauri-drag-region className={styles.bar}>
        <WindowControls />
        {children}
      </div>
      {tabs}
    </header>
  );
}
