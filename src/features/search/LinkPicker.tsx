import { type ReactNode, useState } from "react";
import { Icon } from "../../components/Icon";
import type { ChosenLink } from "../../components/markdown/live";
import { fileAddress, nameOfFile } from "../../components/markdown/fileLinks";
import {
  recordAddress,
  type RecordKind,
} from "../../components/markdown/recordLinks";
import { typedAddress, webAddress } from "../../components/markdown/webAddress";
import { PickDialog } from "../../components/PickDialog";
import type { Codebase } from "../../ipc/types/Codebase";
import type { FoundRecord } from "../../ipc/types/FoundRecord";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { FileIcon } from "../code/FileIcon";
import { codebaseName, nameOf } from "../code/places";
import { KindIcon } from "../items/KindIcon";
import { useItems } from "../items/queries";
import { useProjects } from "../projects/queries";
import { TrackerIcon } from "../trackers/Marks";
import { useTrackers } from "../trackers/queries";
import { errorWords } from "../words";
import { useFoundFiles, useFoundRecords } from "./queries";
import { iconOf } from "./results";
import { useWorkspaceName } from "../workspaces/queries";

/** How many files are listed. More letters find the others. */
const FILES = 50;
/** How many items are offered before anything is typed. */
const RECENT = 6;

export interface LinkPickerProps {
  /** The item that the link is in. */
  readonly place: ItemOfPlace;
  /** Those of its project. */
  readonly codebases: readonly Codebase[];
  /** Where the link leads to now, when there is one already. */
  readonly href?: string;
  readonly onPick: (link: ChosenLink) => void;
  readonly onClose: () => void;
}

interface Row extends ChosenLink {
  readonly id: string;
  readonly name: string;
  readonly note?: string;
  readonly icon: ReactNode;
}

/** What a record is called in a text. A ticket is known by its name, as in `PAY-12`. */
export const nameOfRecord = ({ what, title }: FoundRecord) =>
  what.type === "ticket" ? what.name : title;

const rowOf = (
  kind: RecordKind,
  id: string,
  words: string,
  icon: ReactNode,
): Row => ({ id, name: words, words, icon, href: recordAddress({ kind, id }) });

/**
 * Finds what a text is to link to: everything that was written in the workspace, what is in the project of the item
 * first, then the files of its codebases, and an address of the web that is typed or pasted.
 */
export function LinkPicker({
  place,
  codebases,
  href,
  onPick,
  onClose,
}: LinkPickerProps) {
  const { workspaceId, projectId } = place;
  const before = webAddress(href) ? href! : "";
  const [typed, setTyped] = useState(before);
  const sought = typed.trim();
  // Nothing in Strander is called like an address with its scheme.
  const isAddress = /^(https?:\/\/|www\.)/i.test(sought);
  const looked = isAddress ? "" : sought;
  const records = useFoundRecords(
    { workspaceId, projectId: null },
    looked || undefined,
  );
  const files = useFoundFiles(
    { workspaceId, projectId: projectId ?? "" },
    codebases,
    codebases.length > 0 ? looked : "",
  );
  const near = useNear(place);
  const projects = useProjects(workspaceId);
  const workspaceName = useWorkspaceName(workspaceId);

  const placeOf = (record: FoundRecord) => {
    if (record.what.type === "project" || record.projectId === projectId)
      return undefined;
    return record.projectId
      ? projects.data?.find(({ id }) => id === record.projectId)?.details.name
      : workspaceName;
  };
  const { projects: found, items, tickets } = (looked && records.data) || {};
  const all = [found, items, tickets]
    .flatMap((group) => group?.records ?? [])
    .filter(({ id }) => id !== place.id);
  const isNear = (record: FoundRecord) => record.projectId === projectId;
  const ofRecords = [
    ...all.filter(isNear),
    ...all.filter((record) => !isNear(record)),
  ].map((record): Row => {
    const { id, what, title } = record;
    const words = nameOfRecord(record);
    return {
      ...rowOf(what.type, id, words, iconOf(what)),
      name: what.type === "ticket" ? `${words} ${title}` : title,
      note: placeOf(record),
    };
  });
  const ofFiles = ((looked && files.data) || [])
    .slice(0, FILES)
    .map(({ codebase, path }): Row => {
      const file = `${codebaseName(codebase)}/${path}`;
      // Which codebase it is in is worth a word only where there are several.
      const way = codebases.length > 1 ? file : path;
      return {
        id: `${codebase.id}/${path}`,
        name: nameOf(path),
        words: nameOfFile(file),
        note: way.slice(0, Math.max(0, way.lastIndexOf("/"))),
        icon: <FileIcon name={nameOf(path)} />,
        href: fileAddress(file),
      };
    });
  const address = typedAddress(sought);
  const web: Row[] = address
    ? [
        {
          id: "web",
          name: address,
          words: address,
          note: "Web address",
          icon: <Icon name="link" />,
          href: address,
        },
      ]
    : [];
  const none: Row[] =
    href && sought === before
      ? [
          {
            id: "none",
            name: "Remove the link",
            words: "",
            icon: <Icon name="link-off" />,
            href: "",
          },
        ]
      : [];
  const rows = [
    ...(isAddress ? web : []),
    ...(sought ? [] : near),
    ...ofRecords,
    ...ofFiles,
    // `shop.com` can be a file too, and is an address when nothing has that name.
    ...(isAddress ? [] : web),
    ...none,
  ];
  const isLooking =
    looked !== "" &&
    [records, ...(codebases.length > 0 ? [files] : [])].some(
      ({ data, error, isPlaceholderData }) =>
        !error && (data === undefined || isPlaceholderData),
    );
  const nothing = () => {
    const error = records.error ?? files.error;
    if (error) return errorWords(error);
    if (isLooking) return "Looking…";
    return sought ? "Nothing has that." : "Type a name or paste an address.";
  };
  return (
    <PickDialog
      title={href ? "Change the link" : "Link to"}
      find="Find anything, or paste an address"
      typed={before}
      rows={rows}
      isLooking={isLooking}
      onType={setTyped}
      noMatch={nothing()}
      onPick={(id) => {
        const { href, words } = rows.find((row) => row.id === id)!;
        onPick({ href, words });
      }}
      onClose={onClose}
    />
  );
}

/** What is beside the item and is most likely meant: its trackers, and the items that were changed last. */
function useNear({ workspaceId, projectId, id }: ItemOfPlace) {
  const trackers = useTrackers(workspaceId, projectId ?? undefined);
  const items = useItems(workspaceId, projectId);
  return [
    ...(trackers.data ?? []).map(({ tracker: { id, details } }) =>
      rowOf("tracker", id, details.name, <TrackerIcon />),
    ),
    ...(items.data ?? [])
      .filter((item) => item.id !== id)
      .sort((one, other) => other.updatedAt.localeCompare(one.updatedAt))
      .slice(0, RECENT)
      .map(({ id, title, kind }) =>
        rowOf("item", id, title, <KindIcon kind={kind} />),
      ),
  ];
}
