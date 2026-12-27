import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type FileLinks as Links,
  FileLinksContext,
  type FileState,
} from "../components/markdown/fileLinks";
import { type CodePlace, codebaseName } from "../features/code/places";
import { useLinkedFiles } from "../features/code/queries";
import { FilePicker } from "../features/search/FilePicker";
import type { Codebase } from "../ipc/types/Codebase";
import type { ItemsOfPlace } from "../ipc/types/ItemsOfPlace";

export interface FileLinksProps {
  readonly place: ItemsOfPlace;
  /** The codebases of the project, once they are known. */
  readonly codebases?: readonly Codebase[];
  readonly onOpen: (file: CodePlace) => void;
  readonly children: ReactNode;
}

/** Lets the links of an item to files of the code open these, and say when one is gone. */
export function FileLinks({
  place: { workspaceId, projectId },
  codebases,
  onOpen,
  children,
}: FileLinksProps) {
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const [choice, setChoice] = useState<{ end: (file?: string) => void }>();
  const known = useLinkedFiles(workspaceId, projectId, codebases, asked);
  const openNow = useRef<Links["open"]>(undefined);
  useLayoutEffect(() => {
    openNow.current = (file) => {
      const at = known.findIndex((files) => files?.[file]);
      const codebase = codebases?.[at];
      if (codebase)
        onOpen({
          codebaseId: codebase.id,
          path: file.slice(codebaseName(codebase).length + 1),
        });
    };
  });
  const ask = useCallback(
    (files: readonly string[]) =>
      setAsked((before) =>
        files.every((file) => before.has(file))
          ? before
          : new Set([...before, ...files]),
      ),
    [],
  );
  const canChoose = projectId !== null && !!codebases?.length;
  const links = useMemo<Links>(() => {
    const states = new Map<string, FileState>();
    // Outside a project no codebase is linked.
    const linked = projectId ? codebases : [];
    if (linked)
      for (const file of asked) {
        // Two folders can have one name, and the file is in one of them.
        const own = known.filter((_, at) =>
          file.startsWith(`${codebaseName(linked[at])}/`),
        );
        if (own.length === 0) states.set(file, "unlinked");
        else if (own.some((files) => files?.[file])) states.set(file, "there");
        else if (own.every((files) => files?.[file] === false))
          states.set(file, "gone");
      }
    return {
      states,
      ask,
      open: (file) => openNow.current?.(file),
      ...(canChoose && {
        choose: () =>
          new Promise<string | undefined>((resolve) =>
            setChoice({
              end: (file) => {
                setChoice(undefined);
                resolve(file);
              },
            }),
          ),
      }),
    };
  }, [asked, ask, canChoose, codebases, known, projectId]);
  return (
    <FileLinksContext value={links}>
      {children}
      {choice && projectId && codebases && (
        <FilePicker
          place={{ workspaceId, projectId }}
          codebases={codebases}
          onPick={choice.end}
          onClose={() => choice.end()}
        />
      )}
    </FileLinksContext>
  );
}
