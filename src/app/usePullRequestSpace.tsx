import { type ReactNode, useState } from "react";
import { Icon, LargeIcon } from "../components/Icon";
import { codebaseName } from "../features/code/places";
import {
  firstView,
  pullRequestTabAt,
  pullRequestTabId,
  type PullRequestView,
} from "../features/github/places";
import { PullRequestPage } from "../features/github/PullRequestPage";
import { PullRequestPanel } from "../features/github/PullRequestPanel";
import type { Codebase } from "../ipc/types/Codebase";
import styles from "./Frame.module.css";
import type { Tab } from "./Tabs";

export interface PullRequestSpaceProps {
  readonly workspaceId: string;
  readonly projectId?: string;
  readonly codebases?: readonly Codebase[];
  /** The one that is open in the project, when it has Git. */
  readonly codebase?: Codebase;
  readonly now: Date;
  readonly tabs: readonly string[];
  /** The id of the tab on screen, in the side in use. */
  readonly openId?: string;
  readonly onOpen: (id: string) => void;
  readonly onClose: (ids: string[]) => void;
  readonly onTerminal: () => void;
  /** The items of trackers that a pull request is linked to. */
  readonly linkedTo: (codebaseId: string, number: number) => ReactNode;
}

/** What each part of the window shows of the pull requests of a project. */
export function usePullRequestSpace({
  workspaceId,
  projectId,
  codebases,
  codebase,
  now,
  tabs,
  openId,
  onOpen,
  onClose,
  onTerminal,
  linkedTo,
}: PullRequestSpaceProps) {
  /** What the person looks at in each pull request, by the id of its tab. */
  const [views, setViews] = useState<Readonly<Record<string, PullRequestView>>>(
    {},
  );
  const placeOf = (id?: string) => {
    const place = pullRequestTabAt(id);
    const linked = codebases?.find((one) => one.id === place?.codebaseId);
    return place && linked && { ...place, codebase: linked };
  };
  const open = projectId ? placeOf(openId) : undefined;
  const closeOf = (codebaseId: string) =>
    onClose(
      tabs.filter((id) => pullRequestTabAt(id)?.codebaseId === codebaseId),
    );

  return {
    /** The switch of the panel, for the strip at the left. */
    button: (isShown: boolean, onPress: () => void) =>
      codebase && (
        <button
          type="button"
          aria-label="Pull requests"
          aria-pressed={isShown}
          className={styles.switch}
          onClick={onPress}
        >
          <LargeIcon name="pull-request" />
        </button>
      ),

    panel: (onHide: () => void) =>
      projectId &&
      codebase && (
        <PullRequestPanel
          key={codebase.id}
          codebase={{ workspaceId, projectId, id: codebase.id }}
          name={codebaseName(codebase)}
          allowed={codebase.pullRequestsOf}
          openNumber={
            open?.codebaseId === codebase.id ? open.number : undefined
          }
          onOpen={(number) =>
            onOpen(pullRequestTabId({ codebaseId: codebase.id, number }))
          }
          onTurnedOff={() => closeOf(codebase.id)}
          onTerminal={onTerminal}
          now={now}
          onHide={onHide}
        />
      ),

    /** The tab with that id, or nothing for a tab of anything else, or of a codebase that is not linked any more. */
    tab(id: string): Tab | undefined {
      const place = placeOf(id);
      return (
        place && {
          id,
          icon: <Icon name="pull-request" />,
          title: `#${place.number}`,
        }
      );
    },

    closeOf,

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf(id?: string) {
      const open = projectId ? placeOf(id) : undefined;
      return {
        /** The one that it is. */
        open: open && { codebaseId: open.codebaseId, number: open.number },

        /** Whether a pull request has the page. */
        isOpen: open !== undefined,
        /** The way to what is on screen, from the codebase. */
        way: open && [codebaseName(open.codebase), `#${open.number}`],
        page: open && projectId && id && (
          <PullRequestPage
            key={id}
            codebase={{ workspaceId, projectId, id: open.codebaseId }}
            number={open.number}
            view={views[id] ?? firstView}
            onView={(view) => setViews((all) => ({ ...all, [id]: view }))}
            onTerminal={onTerminal}
            linked={linkedTo(open.codebaseId, open.number)}
            now={now}
          />
        ),
      };
    },
  };
}
