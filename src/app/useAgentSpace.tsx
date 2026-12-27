import type { ReactNode } from "react";
import { LargeIcon } from "../components/Icon";
import { ActivityPanel } from "../features/activity/ActivityPanel";
import { ChangePage } from "../features/activity/ChangePage";
import { changeTabAt, changeTabId } from "../features/activity/places";
import { PlaceIcon } from "../features/activity/PlaceIcon";
import { useActivity } from "../features/activity/queries";
import { AgentCard } from "../features/agents/AgentCard";
import { AgentPill } from "../features/agents/AgentPill";
import { AgentWorkProvider } from "../features/agents/AgentWork";
import { useAgents, useNoteOpen } from "../features/agents/queries";
import { byUrgency } from "../features/agents/states";
import { trackerTabId } from "../features/trackers/places";
import type { Activity } from "../ipc/types/Activity";
import type { ActivityOfPlace } from "../ipc/types/ActivityOfPlace";
import type { Agent } from "../ipc/types/Agent";
import type { OpenNow } from "../ipc/types/OpenNow";
import type { Project } from "../ipc/types/Project";
import styles from "./Frame.module.css";
import type { Tab } from "./Tabs";

const NOBODY: readonly Agent[] = [];
const NOTHING: readonly Activity[] = [];

/** The id of the tab of what something was done in. */
const tabIdOf = (place: ActivityOfPlace) =>
  place.in === "item"
    ? place.id
    : trackerTabId({ trackerId: place.trackerId, ticketId: place.id });

export interface AgentSpaceProps {
  readonly workspaceId: string;
  readonly projectId?: string;
  readonly projects?: readonly Project[];
  readonly now: Date;
  /** The id of the tab on screen. */
  readonly tabId?: string;
  /** What the person has open, for the apps that ask. */
  readonly open: Pick<OpenNow, "recordId" | "codebaseId" | "file">;
  readonly isShown: boolean;
  readonly onShow: (isShown: boolean) => void;
  readonly onOpen: (id: string, projectId?: string) => void;
}

/** What each part of the window shows of what was done here, and of the apps that do something now. */
export function useAgentSpace({
  workspaceId,
  projectId,
  projects,
  now,
  tabId,
  open,
  isShown,
  onShow,
  onOpen,
}: AgentSpaceProps) {
  const state = useAgents();
  const { data: activity = NOTHING } = useActivity(
    workspaceId,
    projectId ?? null,
  );
  const agents = state?.agents ?? NOBODY;
  useNoteOpen({ workspaceId, projectId: projectId ?? null, ...open });
  const changeOf = (id?: string) => {
    const change = changeTabAt(id);
    return activity.find((one) => one.id === change);
  };
  const shown = changeOf(tabId);

  return {
    /** Whether an app waits in front of the window for the person to decide. */
    isCovered: (state?.waiting.length ?? 0) > 0,

    /** Lets the views in the window show what the apps do to their records. */
    around: (children: ReactNode) => (
      <AgentWorkProvider
        workspaceId={workspaceId}
        now={now}
        agents={agents}
        activity={activity}
      >
        {children}
      </AgentWorkProvider>
    ),

    pill: (
      <AgentPill
        agents={agents}
        now={now}
        isActivityShown={isShown}
        onPress={() => onShow(!isShown)}
      />
    ),

    /** The switch of the panel, for the strip at the right. */
    button: (
      <button
        type="button"
        aria-label="Activity"
        aria-pressed={isShown}
        className={styles.switch}
        onClick={() => onShow(!isShown)}
      >
        <LargeIcon name="clock" />
      </button>
    ),

    panel: isShown && (
      <ActivityPanel
        // Its neighbours have the id of the project as their key too.
        key={`activity ${projectId}`}
        workspaceId={workspaceId}
        projectId={projectId}
        projects={projects}
        now={now}
        onOpen={({ place, projectId }) =>
          onOpen(tabIdOf(place), projectId ?? undefined)
        }
        onShowChange={({ id, projectId }) =>
          onOpen(changeTabId(id), projectId ?? undefined)
        }
        onHide={() => onShow(false)}
      >
        {byUrgency(agents, now).map((agent) => (
          <AgentCard
            key={agent.id}
            agent={agent}
            workspaceId={workspaceId}
            now={now}
            onOpen={({ place, projectId }) =>
              onOpen(tabIdOf(place), projectId ?? undefined)
            }
          />
        ))}
      </ActivityPanel>
    ),

    /** The tab with that id, or nothing for a tab of anything else, or of a change that is not listed any more. */
    tab(id: string): Tab | undefined {
      const change = changeOf(id);
      return (
        change && {
          id,
          icon: <PlaceIcon place={change.place} />,
          title: `${change.place.title}, changes`,
        }
      );
    },

    /** Whether a change has the page. */
    isOpen: shown !== undefined,
    page: shown && (
      <ChangePage
        key={shown.id}
        workspaceId={workspaceId}
        activity={shown}
        now={now}
        onOpen={() =>
          onOpen(tabIdOf(shown.place), shown.projectId ?? undefined)
        }
      />
    ),
  };
}
