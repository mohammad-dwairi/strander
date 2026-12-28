import { Button } from "../components/Button";
import { ListPage } from "../components/ListPage";
import { pathWords } from "../features/folders/tree";
import { KindIcon } from "../features/items/KindIcon";
import { newWords } from "../features/items/kindWords";
import { latest } from "../features/items/latest";
import { Mark } from "../features/Mark";
import { momentWords } from "../features/words";
import type { Folder } from "../ipc/types/Folder";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import { type Listed, listWords } from "./lists";

export interface AllOfProps {
  readonly what: Listed;
  /** What the core gave, or nothing until it did. */
  readonly projects?: readonly Project[];
  readonly items?: readonly ItemSummary[];
  /** The folders that the items are in, which are named beside them. */
  readonly folders: readonly Folder[];
  readonly now: Date;
  readonly onOpenProject: (id: string) => void;
  readonly onOpenItem: (id: string) => void;
  readonly onCreate: (what: Listed) => void;
}

const byName = new Intl.Collator(undefined, { numeric: true });

/** The page with every project by its name, or with every item of a kind in what is open, the last changed first. */
export function AllOf({
  what,
  projects,
  items,
  folders,
  now,
  onOpenProject,
  onOpenItem,
  onCreate,
}: AllOfProps) {
  const isOfProjects = what === "project";
  if (!(isOfProjects ? projects : items)) return null;
  const { one, many } = listWords(what);
  const rows = isOfProjects
    ? projects!
        .toSorted((a, b) => byName.compare(a.details.name, b.details.name))
        .map(({ id, colour, details: { name, description } }) => ({
          id,
          name,
          icon: <Mark name={name} colour={colour} size="large" />,
          about: description,
        }))
    : latest(items!.filter(({ kind }) => kind === what)).map(
        ({ id, title, updatedAt, folderId }) => ({
          id,
          name: title,
          icon: <KindIcon kind={what} />,
          end: [pathWords(folders, folderId), momentWords(updatedAt, now)]
            .filter(Boolean)
            .join(" · "),
        }),
      );
  return (
    <ListPage
      title={many}
      rows={rows}
      isTall={isOfProjects}
      find="Find by name"
      empty={`No ${many.toLowerCase()} yet.`}
      noMatch={`No ${one} has that name.`}
      action={
        <Button icon="plus" onPress={() => onCreate(what)}>
          {`New ${isOfProjects ? one : newWords(what)}`}
        </Button>
      }
      onOpen={isOfProjects ? onOpenProject : onOpenItem}
    />
  );
}
