import { useState } from "react";
import { Icon, MenuItem, Submenu } from "../../../components/controls";
import { useApps } from "../../../records/codebase";
import type { FileMenuProps } from "./file-menu";

/** Where this Mac keeps the identifier of the app that was chosen last. */
const LAST = "last-app";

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
