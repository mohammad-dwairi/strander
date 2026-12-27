import { useState } from "react";
import { PickDialog } from "../../components/PickDialog";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebasesOfProject } from "../../ipc/types/CodebasesOfProject";
import { FileIcon } from "../code/FileIcon";
import { codebaseName, nameOf } from "../code/places";
import { errorWords } from "../words";
import { useFoundFiles } from "./queries";

export interface FilePickerProps {
  readonly place: CodebasesOfProject;
  readonly codebases: readonly Codebase[];
  /** Gets the name of the folder of the codebase and the way in it, such as `shop/src/Price.java`. */
  readonly onPick: (file: string) => void;
  readonly onClose: () => void;
}

/** Finds a file in the codebases of a project by its name, to link it. */
export function FilePicker({
  place,
  codebases,
  onPick,
  onClose,
}: FilePickerProps) {
  const [typed, setTyped] = useState("");
  const sought = typed.trim();
  const { data, error, isPlaceholderData } = useFoundFiles(
    place,
    codebases,
    sought,
  );
  const rows = ((sought && data) || []).map(({ codebase, path }) => {
    const file = `${codebaseName(codebase)}/${path}`;
    // Which codebase it is in is worth a word only where there are several.
    const way = codebases.length > 1 ? file : path;
    return {
      id: `${codebase.id}/${path}`,
      file,
      name: nameOf(path),
      note: way.slice(0, Math.max(0, way.lastIndexOf("/"))),
      icon: <FileIcon name={nameOf(path)} />,
    };
  });
  const nothing = () => {
    if (error) return errorWords(error);
    if (!sought) return "Type a part of its name.";
    return data && !isPlaceholderData ? "No file has this name." : "Looking…";
  };
  return (
    <PickDialog
      title="Link to a file"
      find="Find a file by its name"
      rows={rows}
      onType={setTyped}
      noMatch={nothing()}
      onPick={(id) => onPick(rows.find((row) => row.id === id)!.file)}
      onClose={onClose}
    />
  );
}
