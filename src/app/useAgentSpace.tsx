import type { ReactNode } from "react";
import { LargeIcon } from "../components/Icon";
import { ActivityPanel } from "../features/activity/ActivityPanel";
import { ChangePage } from "../features/activity/ChangePage";
import { titleOf } from "../features/activity/activityWords";
import { changeTabAt, changeTabId } from "../features/activity/places";
import { PlaceIcon } from "../features/activity/PlaceIcon";
import { useActivity } from "../features/activity/queries";
import { AgentCard } from "../features/agents/AgentCard";
import { AgentPill } from "../features/agents/AgentPill";
import { AgentWorkProvider } from "../features/agents/AgentWork";
import { useAgents, useNoteOpen } from "../features/agents/queries";
import { byUrgency } from "../features/agents/states";
import { pullRequestTabId } from "../features/github/places";
import { trackerTabId } from "../features/trackers/places";
import type { Activity } from "../ipc/types/Activity";
import type { ActivityOfPlace } from "../ipc/types/ActivityOfPlace";
import type { Agent } from "../ipc/types/Agent";
import type { Claim } from "../ipc/types/Claim";
import type { OpenNow } from "../ipc/types/OpenNow";
import type { Project } from "../ipc/types/Project";
import styles from "./Frame.module.css";
import type { Tab } from "./Tabs";

const NOBODY: readonly Agent[] = [];
const UNCLAIMED: readonly Claim[] = [];
const NOTHING: readonly Activity[] = [];

/** The id of the tab of what something was done in, or nothing for what is on a home page. */
function tabIdOf(place: ActivityOfPlace) {
  switch (place.in) {
    case "item":
      return place.id;
    case "ticket":
      return trackerTabId({ trackerId: place.trackerId, ticketId: place.id });
    case "tracker":
      return trackerTabId({ trackerId: place.id });
    case "pull-request":
      return pullRequestTabId(place);
  }
}

export interface AgentSpaceProps {
  readonly workspaceId: string;
  readonly projectId?: string;
  readonly projects?: readonly Project[];
  readonly now: Date;
  /** What the person has open, for the apps that ask. */
  readonly open: Pick<
    OpenNow,
    "recordId" | "codebaseId" | "file" | "pullRequest"
  >;
  readonly isShown: boolean;
  readonly onShow: (isShown: boolean) => void;
  /** Opens the tab with that id, or without one the home page. */
  readonly onOpen: (id?: string, projectId?: string) => void;
}

/** What each part of the window shows of what was done here, and of the apps that do something now. */
export function useAgentSpace({
  workspaceId,
  projectId,
  projects,
  now,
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
        claims={state?.claims ?? UNCLAIMED}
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
          title: `${titleOf(change.place)}, changes`,
        }
      );
    },

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf(id?: string) {
      const shown = changeOf(id);
      return {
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
    },
  };
}
