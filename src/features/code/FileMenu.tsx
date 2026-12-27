import { useState } from "react";
import { Icon } from "../../components/Icon";
import { MenuItem, MoreMenu, Submenu } from "../../components/Menu";
import { useApps } from "./queries";

/** Where this Mac keeps the identifier of the app that was chosen last. */
const LAST = "last-app";

export interface FileMenuProps {
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void;
}

/** What is done seldom with a file: to go on with it in another app. The one that was chosen last is there at once. */
export function FileMenu({ onOpenIn }: FileMenuProps) {
  const { data: apps = [] } = useApps();
  const [lastId, setLastId] = useState(() => localStorage.getItem(LAST));
  const last = apps.find(({ id }) => id === lastId);
  if (apps.length === 0) return null;
  const openIn = (id: string) => {
    localStorage.setItem(LAST, id);
    setLastId(id);
    onOpenIn(id);
  };
  return (
    <MoreMenu>
      {last && (
        <MenuItem
          icon={<Icon name="open" />}
          name={`Open in ${last.name}`}
          onAction={() => openIn(last.id)}
        />
      )}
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
    </MoreMenu>
  );
}
