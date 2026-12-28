import { useState } from "react";
import { Button } from "react-aria-components";
import {
  Banner,
  Button as TextButton,
  Buttons,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuLine,
} from "../../../components/controls";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CommandError } from "../../../ipc/types/command-error";
import { codebaseName, type CodeFiles } from "../../../records/codebase";
import { coloursOf, useGitState } from "../../../records/git";
import { errorWords } from "../../../records/words";
import { GitBar, GitError, type PullRequestOffer } from "../../git";
import type { CodeTarget, NewCodePlace } from "../dialogs";
import styles from "./code-panel.module.css";
import { Files } from "./files";
import { newCode } from "./new-code";
import { NONE } from "./rows";

export interface CodePanelProps {
  readonly workspaceId: string;
  readonly projectId: string;
  /** Nothing until they are read. */
  readonly codebases?: readonly Codebase[];
  readonly error: CommandError | null;
  readonly onRetry: () => void;
  /** The one that is open. */
  readonly codebase?: Codebase;
  readonly onCodebase: (id: string) => void;
  /** Opens one in another window too. */
  readonly onOpenWindow: (id: string) => void;
  /** The way of the file on screen, when it is of this codebase. */
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
  /** Asks for the name of a new file or folder. */
  readonly onCreate: (place: NewCodePlace) => void;
  /** Asks for another name. */
  readonly onRename: (target: CodeTarget) => void;
  /** Asks before files and folders go to the Trash. */
  readonly onDelete: (targets: readonly CodeTarget[]) => void;
  /** The folder that was created last, or what got its name last, which comes into sight and is selected. */
  readonly newEntry?: { readonly path: string };
  /** Whether the person is asked about a row, over the window. */
  readonly isAsking: boolean;
  /** The ways of the folders that are open in each codebase. */
  readonly openFolders: Readonly<Record<string, ReadonlySet<string>>>;
  readonly onOpenFolders: (
    codebaseId: string,
    change: (open: ReadonlySet<string>) => ReadonlySet<string>,
  ) => void;
  readonly onLink: () => void;
  readonly onUnlink: (codebase: Codebase) => void;
  readonly files: CodeFiles;
  /** Shows what was changed since the last commit. */
  readonly onCommit: () => void;
  /** Opens the search for a text. */
  readonly onFind: () => void;
  readonly pulls?: PullRequestOffer;
  readonly onHide: () => void;
}

/** The codebases of a project, one at a time, and the files of the open one. */
export function CodePanel({
  workspaceId,
  projectId,
  codebases,
  error,
  onRetry,
  codebase,
  onCodebase,
  onOpenWindow,
  openPath,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  newEntry,
  isAsking,
  openFolders,
  onOpenFolders,
  onLink,
  onUnlink,
  files,
  onCommit,
  onFind,
  pulls,
  onHide,
}: CodePanelProps) {
  /** Counts how often the person asked for the open file. */
  const [asked, setAsked] = useState(0);
  const place = codebase && { workspaceId, projectId, id: codebase.id };
  const git = useGitState(place);
  return (
    <section aria-label="Code" className={styles.panel}>
      <header className={styles.header}>
        {codebase ? (
          <Menu
            label="Codebases"
            trigger={
              <Button className={styles.picker}>
                <span className={styles.name}>{codebaseName(codebase)}</span>
                <Icon name="chevron-down" />
              </Button>
            }
          >
            {codebases?.map((one) => (
              <MenuItem
                key={one.id}
                id={one.id}
                icon={<Icon name="code" />}
                name={codebaseName(one)}
                isCurrent={one === codebase}
                onAction={() => onCodebase(one.id)}
              />
            ))}
            <MenuLine />
            <MenuItem
              icon={<Icon name="open" />}
              name={`Open “${codebaseName(codebase)}” in new window`}
              onAction={() => onOpenWindow(codebase.id)}
            />
            <MenuItem
              icon={<Icon name="link" />}
              name="Link a codebase…"
              onAction={onLink}
            />
            <MenuItem
              icon={<Icon name="link-off" />}
              name={`Unlink “${codebaseName(codebase)}”…`}
              onAction={() => onUnlink(codebase)}
            />
          </Menu>
        ) : (
          <h2 className={styles.title}>Code</h2>
        )}
        {codebase && (
          <>
            <Menu
              label="New"
              trigger={<IconButton icon="plus" label="New file or folder" />}
            >
              {newCode("", onCreate)}
            </Menu>
            <IconButton
              icon="find"
              label="Find text in the code"
              keysOf="findInCode"
              onPress={onFind}
            />
            <IconButton
              icon="target"
              label="Show the open file"
              isDisabled={openPath === undefined}
              onPress={() => setAsked(asked + 1)}
            />
            <IconButton
              icon="collapse"
              label="Collapse all"
              onPress={() => onOpenFolders(codebase.id, () => NONE)}
            />
          </>
        )}
        <IconButton icon="minus" label="Hide code" onPress={onHide} />
      </header>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      {codebases?.length === 0 && (
        <div className={styles.nothing}>
          <p>
            Link the folder of your code to read and change it beside your plans
            and documents.
          </p>
          <Buttons>
            <TextButton kind="primary" onPress={onLink}>
              Link a codebase…
            </TextButton>
          </Buttons>
        </div>
      )}
      {place && git.data && (
        <GitBar
          key={`git-${place.id}`}
          codebase={place}
          state={git.data}
          files={files}
          onCommit={onCommit}
          pulls={pulls}
        />
      )}
      {git.error && error === null && (
        <div className={styles.problem}>
          <GitError error={git.error} />
        </div>
      )}
      {codebase && place && (
        <Files
          key={codebase.id}
          codebase={place}
          colours={coloursOf(git.data?.changes)}
          ignored={git.data?.ignored}
          name={codebaseName(codebase)}
          openPath={openPath}
          onOpen={onOpen}
          onCreate={onCreate}
          onRename={onRename}
          onDelete={onDelete}
          newEntry={newEntry}
          isAsking={isAsking}
          open={openFolders[codebase.id] ?? NONE}
          onOpenFolders={(change) => onOpenFolders(codebase.id, change)}
          asked={asked}
        />
      )}
    </section>
  );
}
