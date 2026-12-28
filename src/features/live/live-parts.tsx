import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type ChosenLink,
  fileOf,
  type Live,
  LiveContext,
  recordAt,
} from "../../components/links";
import type { Codebase } from "../../ipc/types/codebase";
import type { FoundRecord } from "../../ipc/types/found-record";
import type { ItemOfPlace } from "../../ipc/types/item-of-place";
import { codebaseName } from "../../records/codebase";
import type { Writings } from "../../records/item";
import { useAllLookedUp } from "../../records/lookup";
import { LinkPicker, nameOfRecord } from "../search";
import { LiveFile } from "./file";
import { Followed } from "./followed";
import { Controls } from "./part";
import { LiveRecord } from "./record";

export interface LivePartsProps {
  /** The item whose text it is. */
  readonly place: ItemOfPlace;
  /** Those of its project. */
  readonly codebases?: readonly Codebase[];
  readonly writings: Writings;
  readonly onOpen: (record: FoundRecord) => void;
  readonly children: ReactNode;
}

const NONE: readonly Codebase[] = [];

/** Lets the text of an item show trackers, canvases, projects, other items and code as they are now, and open them. */
export function LiveParts({
  place: { workspaceId, projectId, id },
  codebases = NONE,
  writings,
  onOpen,
  children,
}: LivePartsProps) {
  const [asked, setAsked] = useState<readonly string[]>([]);
  const [choice, setChoice] = useState<{
    readonly href?: string;
    readonly end: (link?: ChosenLink) => void;
  }>();
  const ids = asked.map((href) => recordAt(href)!.id);
  const records = useAllLookedUp(workspaceId, ids);
  const now = useRef({ records, asked, onOpen });
  useLayoutEffect(() => {
    now.current = { records, asked, onOpen };
  });
  const ask = useCallback(
    (hrefs: readonly string[]) =>
      setAsked((before) =>
        hrefs.every((href) => before.includes(href))
          ? before
          : [...new Set([...before, ...hrefs])],
      ),
    [],
  );
  const live = useMemo<Live>(
    () => ({
      names: new Map(
        asked.flatMap((href, at) => {
          const record = records[at];
          return record === undefined
            ? []
            : [[href, record && nameOfRecord(record)]];
        }),
      ),
      ask,
      open(href) {
        const { asked, records, onOpen } = now.current;
        const record = records[asked.indexOf(href)];
        if (record) onOpen(record);
      },
      draw({ href, words }, controls) {
        const record = recordAt(href);
        const file = fileOf(href) ?? "";
        return (
          <Controls value={{ ...controls, href, words }}>
            {record ? (
              <LiveRecord
                key={record.id}
                workspaceId={workspaceId}
                projectId={projectId}
                id={record.id}
                href={href}
                words={words}
                writings={writings}
                onOpen={(record) => now.current.onOpen(record)}
              />
            ) : (
              <LiveFile
                key={file}
                file={file}
                words={words}
                codebases={codebases
                  .filter((one) => file.startsWith(`${codebaseName(one)}/`))
                  // Only a project has codebases.
                  .map(({ id }) => ({
                    workspaceId,
                    projectId: projectId!,
                    id,
                  }))}
              />
            )}
          </Controls>
        );
      },
      follow: (hrefs, draw) => (
        <Followed workspaceId={workspaceId} hrefs={hrefs}>
          {draw}
        </Followed>
      ),
      choose: (href) =>
        new Promise<ChosenLink | undefined>((resolve) =>
          setChoice({
            href,
            end: (link) => {
              setChoice(undefined);
              resolve(link);
            },
          }),
        ),
    }),
    [asked, ask, codebases, projectId, records, workspaceId, writings],
  );
  return (
    <LiveContext value={live}>
      {children}
      {choice && (
        <LinkPicker
          place={{ workspaceId, projectId, id }}
          codebases={codebases}
          href={choice.href}
          onPick={choice.end}
          onClose={() => choice.end()}
        />
      )}
    </LiveContext>
  );
}
