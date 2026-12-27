import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";

export interface RenameTerminalProps {
  readonly name: string;
  readonly onRename: (name: string) => void;
  readonly onClose: () => void;
}

/** Gives a terminal the name that its tab shows, until it closes. */
export function RenameTerminal({
  name: before,
  onRename,
  onClose,
}: RenameTerminalProps) {
  const [name, setName] = useState(before);
  return (
    <Dialog
      title="Rename terminal"
      action="Rename"
      isPending={false}
      onSubmit={() => onRename(name.trim())}
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={(name) => (name.trim() ? null : "Give the terminal a name.")}
        maxLength={80}
        autoFocus
        isSelectedOnFocus
      />
    </Dialog>
  );
}
