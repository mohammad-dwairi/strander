import { FileLinksContext, LiveContext } from "../../../components/links";
import type { FoundRecord } from "../../../ipc/types/found-record";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { KindIcon, type Writings } from "../../../records/item";
import { useLookedUp } from "../../../records/lookup";
import { Mark, useProjects } from "../../../records/project";
import { KindMark } from "../../../records/tracker";
import { errorWords } from "../../../records/words";
import { useWorkspaceName } from "../../../records/workspace";
import { ItemContent } from "../../canvas";
import styles from "../live.module.css";
import { Nothing, Part, type PartProps } from "../part";
import { LiveTicket } from "./live-ticket";
import { LiveTracker } from "./live-tracker";

export interface LiveRecordProps {
  readonly workspaceId: string;
  /** The project of the document, or null for one of the workspace itself. */
  readonly projectId: string | null;
  readonly id: string;
  /** The whole address of the link, which can say what of it is shown. */
  readonly href: string;
  /** What the link says, which is what the record was called once. */
  readonly words: string;
  readonly writings: Writings;
  readonly onOpen: (record: FoundRecord) => void;
}

/** A record in a document as it is now: its name, which opens it, and under that the most of it that helps a reader. */
export function LiveRecord({
  workspaceId,
  projectId,
  id,
  href,
  words,
  writings,
  onOpen,
}: LiveRecordProps) {
  const { data: record, error } = useLookedUp({ workspaceId, id });
  const projects = useProjects(workspaceId);
  const workspaceName = useWorkspaceName(workspaceId);
  if (error) return <Nothing words={words}>{errorWords(error)}</Nothing>;
  if (record === undefined) return <div aria-busy className={styles.waiting} />;
  if (record === null)
    return (
      <Nothing words={words}>This is not in the workspace any more.</Nothing>
    );
  const { what, title } = record;
  const at = {
    ...record,
    workspaceId,
    onOpen: () => onOpen(record),
    // Where it is says something only when that is somewhere else.
    fact:
      what.type !== "project" && record.projectId !== projectId
        ? record.projectId
          ? projects.data?.find((one) => one.id === record.projectId)?.details
              .name
          : workspaceName
        : undefined,
  };
  switch (what.type) {
    case "project": {
      const project = projects.data?.find((one) => one.id === id);
      return (
        <Part
          {...at}
          knot={`mark-${project?.colour ?? "workspace"}`}
          icon={
            <Mark
              name={project?.details.name ?? title}
              colour={project?.colour}
              size="small"
            />
          }
        >
          {project?.details.description && (
            <p className={styles.words}>{project.details.description}</p>
          )}
        </Part>
      );
    }
    case "tracker":
      return (
        <LiveTracker
          {...at}
          href={href}
          tracker={{ workspaceId, projectId: record.projectId!, id }}
        />
      );
    case "ticket":
      return (
        <LiveTicket
          {...at}
          tracker={{
            workspaceId,
            projectId: record.projectId!,
            id: what.trackerId,
          }}
          name={what.name}
          icon={<KindMark kind={what.kind} />}
        />
      );
    case "item":
      return (
        <Part
          {...at}
          knot={`kind-${what.kind}`}
          icon={<KindIcon kind={what.kind} />}
        >
          <div data-kind={what.kind} className={styles.item}>
            {/* What it shows can lead back to this document, and its files can be those of another project. */}
            <LiveContext value={undefined}>
              <FileLinksContext value={undefined}>
                <ItemContent
                  place={{ workspaceId, projectId: record.projectId, id }}
                  writings={writings}
                  hasWords
                />
              </FileLinksContext>
            </LiveContext>
          </div>
        </Part>
      );
  }
}

export type OfTracker = Omit<
  PartProps,
  "icon" | "knot" | "children" | "choices"
> & {
  readonly tracker: TrackerAt;
};
