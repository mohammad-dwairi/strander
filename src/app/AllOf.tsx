import { Button } from "../components/Button";
import { ListPage } from "../components/ListPage";
import { KindIcon } from "../features/items/KindIcon";
import { latest } from "../features/items/latest";
import { Mark } from "../features/Mark";
import { momentWords } from "../features/words";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import { type Listed, listWords } from "./lists";

export interface AllOfProps {
  readonly what: Listed;
  /** What the core gave, or nothing until it did. */
  readonly projects?: readonly Project[];
  readonly items?: readonly ItemSummary[];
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
        ({ id, title, updatedAt }) => ({
          id,
          name: title,
          icon: <KindIcon kind={what} />,
          end: momentWords(updatedAt, now),
        }),
      );
  return (
    <ListPage
      title={many}
      rows={rows}
      isTall={isOfProjects}
      find={isOfProjects ? "Find by name" : "Find by title"}
      empty={`No ${many.toLowerCase()} yet.`}
      noMatch={
        isOfProjects ? "No project has that name." : `No ${one} has that title.`
      }
      action={
        <Button
          icon={isOfProjects ? "folder" : what}
          onPress={() => onCreate(what)}
        >
          {`New ${one}`}
        </Button>
      }
      onOpen={isOfProjects ? onOpenProject : onOpenItem}
    />
  );
}
