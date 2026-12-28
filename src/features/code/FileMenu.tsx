import { type ReactNode, useState } from "react";
import { Icon } from "../../components/Icon";
import { MenuItem, MenuLine, MoreMenu, Submenu } from "../../components/Menu";
import { useApps } from "./queries";

/** Where this Mac keeps the identifier of the app that was chosen last. */
const LAST = "last-app";

export interface FileMenuProps {
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void;
  /** What else can be done with it, before that. */
  readonly children?: ReactNode;
}

/** What is done seldom with a file, such as to go on with it in another app. The one that was chosen last is there at once. */
export function FileMenu({ onOpenIn, children }: FileMenuProps) {
  const { data: apps = [] } = useApps();
  if (apps.length === 0 && !children) return null;
  return (
    <MoreMenu>
      {children}
      {children && apps.length > 0 && <MenuLine />}
      <OpenItems onOpenIn={onOpenIn} />
    </MoreMenu>
  );
}

/** What opens a file in another app, in any menu of it. It is made anew each time one opens, so it knows the last app. */
export function OpenItems({ onOpenIn }: Pick<FileMenuProps, "onOpenIn">) {
  const { data: apps = [] } = useApps();
  const [lastId] = useState(() => localStorage.getItem(LAST));
  const last = apps.find(({ id }) => id === lastId);
  const openIn = (id: string) => {
    localStorage.setItem(LAST, id);
    onOpenIn(id);
  };
  return (
    <>
      {last && (
        <MenuItem
          icon={<Icon name="open" />}
          name={`Open in ${last.name}`}
          onAction={() => openIn(last.id)}
        />
      )}
      {apps.length > 0 && (
        <Submenu icon={<Icon name="open" />} name="Open with">
          {apps.map(({ id, name }) => (
            <MenuItem
              key={id}
              id={id}
              name={name}
              isCurrent={id === lastId}
              onAction={() => openIn(id)}
            />
          ))}
        </Submenu>
      )}
    </>
  );
}
