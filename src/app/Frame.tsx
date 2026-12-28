import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { v7 as newId } from "uuid";
import { afterFocusReturns } from "../components/afterFocusReturns";
import { Banner } from "../components/Banner";
import { dropRepeatedClick } from "../components/dropRepeatedClick";
import { showProjectColour } from "../components/appearance";
import { IconButton } from "../components/Button";
import { LargeIcon } from "../components/Icon";
import { type KeyActions, useKeys } from "../components/keymap/useKeys";
import { ResizeHandle } from "../components/ResizeHandle";
import { AccessDialog } from "../features/agents/AccessDialog";
import { changeTabAt } from "../features/activity/places";
import { NewAnnouncement } from "../features/announcements/AnnouncementForm";
import { CanvasPage } from "../features/canvas/CanvasPage";
import {
  type CodeTarget,
  DeleteCode,
  LinkCodebase,
  NewCode,
  type NewCodePlace,
  RenameCode,
  UnlinkCodebase,
} from "../features/code/CodeDialogs";
import { type CodeFiles, useChosenLines } from "../features/code/codeFiles";
import { CodePanel } from "../features/code/CodePanel";
import { FileIcon } from "../features/code/FileIcon";
import { ItemLinks } from "./ItemLinks";
import { FileMenu } from "../features/code/FileMenu";
import { FilePath } from "../features/code/FilePath";
import { BlameItem, FilePage, FileState } from "../features/code/FilePage";
import {
  codebaseName,
  changesTabId,
  codeTabAt,
  type CodePlace,
  type PlaceOfWorktree,
  worktreeTabId,
  codeTabId,
  commitTabId,
  isPlainFile,
  isWithin,
  movedPath,
  ownFileAt,
  codeTitle,
  foldersTo,
  nameOf,
} from "../features/code/places";
import { useCodebases, useOpenInApp } from "../features/code/queries";
import { useOpenCodebase } from "../features/code/useOpenCodebase";
import { useFolders } from "../features/folders/queries";
import { idsIn, itemsOf, itemToMove, pathTo } from "../features/folders/tree";
import { useMove } from "../features/folders/useMove";
import { coloursOf, namesColour } from "../features/git/changes";
import { ChangesPage } from "../features/git/ChangesPage";
import { CommitFilePage } from "../features/git/CommitFilePage";
import { CommitPanel } from "../features/git/CommitPanel";
import { type CommitDraft, emptyDraft } from "../features/git/drafts";
import {
  shortHash,
  wholeHistory,
  type HistoryView,
} from "../features/git/history";
import { GitKeys } from "../features/git/GitKeys";
import { HistoryPanel } from "../features/git/HistoryPanel";
import { WorktreeFilePage } from "../features/git/WorktreeFilePage";
import { useGitState } from "../features/git/queries";
import { pullRequestTabAt } from "../features/github/places";
import { nothingCaptured } from "../features/home/Capture";
import { Home } from "../features/home/Home";
import { NewReminder } from "../features/home/NewReminder";
import { KeymapDialog } from "../features/keymap/KeymapDialog";
import { DeleteItem } from "../features/items/DeleteItem";
import { Details } from "../features/items/Details";
import { ItemActions } from "../features/items/ItemActions";
import { ItemList } from "../features/items/ItemList";
import { ItemPage } from "../features/items/ItemPage";
import { NewItem } from "../features/items/NewItem";
import { RenameItem } from "../features/items/RenameItem";
import {
  copyName,
  detailsOf,
  emptyDetails,
  nextScratchName,
} from "../features/items/draft";
import { projectKinds } from "../features/items/kindWords";
import { useSavePage } from "../features/copies/queries";
import { PageTab } from "../features/pages/PageTab";
import {
  useCopyItem,
  useCreateItem,
  useImportPage,
  useItems,
} from "../features/items/queries";
import type { Writings } from "../features/items/writings";
import { usePinning } from "../features/pins/usePinning";
import { trackerTabAt, trackerTabId } from "../features/trackers/places";
import { NewProject, ProjectSettings } from "../features/projects/ProjectForm";
import { OtherProject } from "../features/projects/OtherProject";
import { ProjectHome } from "../features/projects/ProjectHome";
import { useProjects } from "../features/projects/queries";
import { isOfCode, type SearchKind } from "../features/search/kinds";
import { SearchDialog } from "../features/search/SearchDialog";
import { TerminalPanel } from "../features/terminal/TerminalPanel";
import { type Terminals, useTerminals } from "../features/terminal/terminals";
import type { TicketWritings } from "../features/trackers/ticketWritings";
import { useOpenWindow } from "../features/windows/queries";
import { errorWords } from "../features/words";
import {
  NewWorkspace,
  RenameWorkspace,
} from "../features/workspaces/WorkspaceForm";
import type { FoundRecord } from "../ipc/types/FoundRecord";
import type { Folder } from "../ipc/types/Folder";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Pin } from "../ipc/types/Pin";
import type { RecentItem } from "../ipc/types/RecentItem";
import type { Shown } from "../ipc/types/Shown";
import type { WindowStart } from "../ipc/types/WindowStart";
import type { Workspace } from "../ipc/types/Workspace";
import { AllOf } from "./AllOf";
import { Contents } from "./Contents";
import type { ItemTask } from "./ContentsMenu";
import { FolderDialogs, type FolderTask } from "./FolderDialogs";
import styles from "./Frame.module.css";
import { type Listed, listedAt, ListedIcon, listId, listWords } from "./lists";
import { useOpenRows } from "./openRows";
import {
  keepRecentProject,
  recentFirst,
  recentProjects,
} from "./recentProjects";
import { usePanelHeight, usePanelShown, usePanelWidth } from "./panelWidths";
import { Copying } from "./Copying";
import { Presenting } from "./Presenting";
import { ProjectTabs } from "./ProjectTabs";
import { dropAcross } from "./dropAcross";
import { SHARES, SplitHandle, useShare } from "./SplitHandle";
import { StatusBar } from "./StatusBar";
import { type Tab, Tabs } from "./Tabs";
import { TitleBar, Toolbar } from "./TitleBar";
import { useAgentSpace } from "./useAgentSpace";
import { hasOwnMenu } from "./useContextMenu";
import { useFocusSide } from "./useFocusSide";
import { useIsTabbing } from "./useIsTabbing";
import { useKeptScroll } from "./useKeptScroll";
import { useNow } from "./useNow";
import { type KeptPlaces, usePlaces } from "./usePlaces";
import { usePullRequestSpace } from "./usePullRequestSpace";
import { useTrackerSpace } from "./useTrackerSpace";
import { WorkspaceMenu } from "./WorkspaceMenu";

type OpenDialog =
  | "rename-workspace"
  | "new-workspace"
  | "new-reminder"
  | "new-project"
  | "new-announcement"
  | "project-settings"
  | `new-${(typeof projectKinds)[number]}`
  | "rename-item"
  | "delete-item"
  | "link-codebase"
  | "ai-access"
  | "keymap";

export interface FrameProps {
  readonly workspace: Workspace;
  /** All of them. */
  readonly workspaces: readonly Workspace[];
  /** What was open in each of them. */
  readonly kept: KeptPlaces;
  /** The item of the workspace itself that the person came for. */
  readonly firstId?: string;
  readonly writings: Writings;
  readonly codeFiles: CodeFiles;
  readonly ticketWritings: TicketWritings;
  readonly terminals: Terminals;
  /** What the person pressed a notification about, until `onShown`. */
  readonly shown?: Shown;
  readonly onShown: () => void;
  /** Goes to another workspace, and there to an item of the workspace itself. */
  readonly onWorkspace: (id: string, itemId?: string) => void;
}

/** Something in a project, or the home page of that. */
interface Elsewhere {
  readonly id?: string;
  /** Nothing for the workspace itself. */
  readonly projectId?: string;
}

type Left = "contents" | "trackers" | "code" | "commit" | "pull requests";

/** Which panels are shown around the page. */
interface Panels {
  readonly left?: Left;
  readonly isDetails: boolean;
  readonly isActivity: boolean;
  readonly isTerminal: boolean;
  readonly isGit: boolean;
}

const noPanels: Panels = {
  isDetails: false,
  isActivity: false,
  isTerminal: false,
  isGit: false,
};

/** How many projects the title bar offers. All of them are on a page of their own. */
const RECENT = 6;

/**
 * An open workspace: the bars, the contents of what is open in it, and the home of the workspace or of one of its
 * projects, a page with all of a kind, or an item with its details.
 */
export function Frame({
  workspace,
  workspaces,
  kept,
  firstId,
  writings,
  codeFiles,
  ticketWritings,
  terminals,
  shown,
  onShown,
  onWorkspace,
}: FrameProps) {
  const projects = useProjects(workspace.id);
  const now = useNow();
  const places = usePlaces(workspace.id, kept, firstId);
  const { projectId: openProjectId, sides: openSides, at } = places;
  const { contentRefs, keepScroll, comeBackTo } = useKeptScroll(
    openSides.map((side) => ({
      projectId: openProjectId,
      // Home covers what is open in no project.
      itemId: openProjectId || places.itemId ? side?.itemId : undefined,
    })),
    at,
  );
  const { focusSide, writeIn } = useFocusSide(contentRefs, at);
  const share = useShare();
  const isTabbing = useIsTabbing();
  const [dialog, setDialog] = useState<OpenDialog>();
  /** The folder that a new item goes into, and the item that is to be renamed or deleted. */
  const [newIn, setNewIn] = useState<Folder>();
  const [chosenId, setChosenId] = useState<string>();
  const [task, setTask] = useState<FolderTask>();
  /** The document that is presented. */
  const [presentedId, setPresentedId] = useState<string>();
  const endPresenting = useCallback(() => setPresentedId(undefined), []);
  /** What is in another project and waits for the person to say that they want to go there. */
  const [asked, setAsked] = useState<Elsewhere>();
  /** The page of a canvas that is presented, or nothing for a document. */
  const [presentedPage, setPresentedPage] = useState<string>();
  /** Where the page of an item was pressed with the right button. */
  /** The document of which a copy for others is made. */
  const [copiedId, setCopiedId] = useState<string>();
  const savePage = useSavePage();
  /** The page of each side whose file is shown in place of what it looks like. */
  const [filesOf, setFilesOf] = useState<
    Readonly<Record<number, string | undefined>>
  >({});
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
  const [isContentsShown, setContentsShown] = usePanelShown("contents", true);
  const [isTrackersOpen, setTrackersOpen] = usePanelShown("trackers", false);
  const [isCodeOpen, setCodeOpen] = usePanelShown("code", false);
  const [isCommitOpen, setCommitOpen] = usePanelShown("commit", false);
  const [isPullsOpen, setPullsOpen] = usePanelShown("pull-requests", false);
  /** The commits that are being prepared, by their codebases. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, CommitDraft>>>(
    {},
  );
  /** What the person looks at in the commits of each codebase. */
  const [histories, setHistories] = useState<
    Readonly<Record<string, HistoryView>>
  >({});
  const [isGitOpen, setGitOpen] = useState(false);
  const [captured, setCaptured] = useState(nothingCaptured);
  const [isNewOpen, setNewOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  /** The panels that were there before all of them were hidden. */
  const [hidden, setHidden] = useState<Panels>({
    ...noPanels,
    left: "contents",
  });
  // Beside the contents, a narrow window would leave little of the page.
  const [hasRoom] = useState(() => window.innerWidth >= 1180);
  const [isDetailsShown, setDetailsShown] = useState(hasRoom);
  const [isActivityShown, setActivityShown] = usePanelShown(
    "activity",
    hasRoom,
  );
  // Everywhere else Activity takes turns with the details, and is there once the person asks for it.
  const [isWorkShown, setWorkShown] = usePanelShown("work", false);
  const contentsWidth = usePanelWidth("contents", 298);
  const detailsWidth = usePanelWidth("details", 264);
  const ticketWidth = usePanelWidth("ticket", 400);
  const activityWidth = usePanelWidth("activity", 320);
  const terminalHeight = usePanelHeight("terminal", 280);
  const gitHeight = usePanelHeight("git", 348);
  const terminal = useTerminals(terminals);
  // They take turns at the bottom, and a key shows the terminal too.
  if (terminal.isShown && isGitOpen) setGitOpen(false);
  const [recent, setRecent] = useState(() => recentProjects(workspace.id));
  const list = projects.data ?? [];
  const byRecent = recentFirst(list, recent);
  // A tab whose project is gone, or not read yet, is not drawn.
  const openProjects = places.projectIds.flatMap(
    (id) => list.find((other) => other.id === id) ?? [],
  );
  const project = list.find(({ id }) => id === places.projectId);
  const other = asked && list.find(({ id }) => id === asked.projectId);
  const ofProject = useItems(workspace.id, project?.id);
  const own = useItems(workspace.id, null);
  /** Where scratches and reminders are, whatever is open. */
  const personalId = workspaces.find(({ isPersonal }) => isPersonal)?.id;
  const ofPersonal = useItems(personalId ?? "", personalId ? null : undefined);
  const items = project ? ofProject : own;
  const here = {
    workspaceId: workspace.id,
    projectId: places.projectId ?? null,
  };
  const folders = useFolders(
    workspace.id,
    places.projectId ? project?.id : null,
  );
  const folderList = folders.data ?? [];
  const { move, sort, error: moveError, reset: forgetMove } = useMove(here);
  const pinning = usePinning(workspace.id, project?.id ?? null);
  const copying = useCopyItem();
  const rows = useOpenRows(project?.id ?? workspace.id);
  const itemList = items.data ?? [];
  const codebases = useCodebases(workspace.id, project?.id);
  const { codebase, open: openCodebase } = useOpenCodebase(
    codebases.data,
    project?.id,
  );
  const codebaseOf = (id: string) =>
    codebases.data?.find((one) => one.id === codeTabAt(id)?.codebaseId);
  /** The ways of the folders that are open in each codebase. The next launch opens none of them. */
  const [openFolders, setOpenFolders] = useState<
    Readonly<Record<string, ReadonlySet<string>>>
  >({});
  /** What the person looks for while the window for it is open, and what they typed there last. */
  const [searchFor, setSearchFor] = useState<SearchKind>();
  const [sought, setSought] = useState("");
  const [unlinkedId, setUnlinkedId] = useState<string>();
  /** Where the file or the folder goes whose name is asked for. */
  const [newCode, setNewCode] = useState<NewCodePlace>();
  /** The file or folder of a codebase that gets another name, and those that go to the Trash. */
  const [renamedCode, setRenamedCode] = useState<CodeTarget>();
  const [deletedCode, setDeletedCode] = useState<readonly CodeTarget[]>();
  /** The way of the folder that was created last, to be shown. */
  const [newEntry, setNewEntry] = useState<{ readonly path: string }>();
  const unlinked = codebases.data?.find(({ id }) => id === unlinkedId);
  /** The file with code whose tab has that id. */
  const fileAt = (id?: string) =>
    id && codebaseOf(id) ? codeTabAt(id) : undefined;
  /** The one on screen, in the side in use. */
  const file = fileAt(places.itemId);
  const codebasePlace = project &&
    codebase && {
      workspaceId: workspace.id,
      projectId: project.id,
      id: codebase.id,
    };
  // The panels of the code and the page of a file ask for it again and again, and nothing else has to.
  const git = useGitState(codebasePlace, false);
  /**
   * What is at the left, where these take turns: the contents, and of the open project its trackers, its code, what was
   * changed in that and its pull requests. Only the person changes it, and what is open stays open meanwhile.
   */
  const left: Left | undefined =
    project && isCommitOpen && git.data
      ? "commit"
      : project && isPullsOpen && git.data
        ? "pull requests"
        : project && isCodeOpen
          ? "code"
          : project && isTrackersOpen
            ? "trackers"
            : isContentsShown
              ? "contents"
              : undefined;
  const showLeft = (panel?: Left) => {
    setCommitOpen(panel === "commit");
    setPullsOpen(panel === "pull requests");
    setCodeOpen(panel === "code");
    setTrackersOpen(panel === "trackers");
    // The others are there in a project alone, and leave the contents as they are everywhere else.
    if (!panel || panel === "contents") setContentsShown(panel === "contents");
  };
  /** Shows a panel at the left, or hides it when it is there. */
  const switchLeft = (panel: Left) =>
    showLeft(left === panel ? undefined : panel);
  const isGitShown =
    isGitOpen && !terminal.isShown && codebasePlace && git.data != null;
  const switchGit = () => {
    if (!isGitShown) terminals.hide();
    setGitOpen(!isGitShown);
  };
  /** Shows what a commit says and did, in the panel of Git. */
  const showCommit = (codebaseId: string, commit: string) => {
    openCodebase(codebaseId);
    setHistories((all) => ({
      ...all,
      [codebaseId]: { ...wholeHistory, commit },
    }));
    terminals.hide();
    setGitOpen(true);
  };
  const colours = coloursOf(git.data?.changes);
  const ignored = new Set(git.data?.ignored);
  /** Whether the last commit has a file, as far as is known of the codebase that is open. */
  const isInHead = ({ codebaseId, path }: CodePlace) =>
    codebaseId === codebase?.id &&
    git.data?.head != null &&
    !["added", "ignored"].includes(namesColour(colours, ignored, path) ?? "");
  const openFile = (path: string) =>
    codebase &&
    openItem(codeTabId({ codebaseId: codebase.id, path }), project?.id);
  /** Opens a file that a text leads to, with the cursor in the line that it names. */
  const openLinkedFile = ({ codebaseId, path }: CodePlace, line?: number) => {
    if (!project) return;
    openItem(codeTabId({ codebaseId, path }), project.id);
    const place = {
      workspaceId: workspace.id,
      projectId: project.id,
      id: codebaseId,
    };
    if (line) void codeFiles.goTo(place, path, { line, at: [0, 0] });
  };
  const openChanges = (path: string) =>
    codebase &&
    openItem(changesTabId({ codebaseId: codebase.id, path }), project?.id);
  const openCommitFile = (commit: string, path: string) =>
    codebase &&
    openItem(
      commitTabId({ codebaseId: codebase.id, path }, commit),
      project?.id,
    );
  const openWorktreeFile = (worktree: PlaceOfWorktree, path: string) =>
    codebase &&
    openItem(
      worktreeTabId({ codebaseId: codebase.id, path }, worktree),
      project?.id,
    );
  /** Opens the codebase of a file that comes on screen in the side in use, so that nobody commits in another one. */
  const follow = (id?: string) => {
    const code = codeTabAt(id);
    if (code) openCodebase(code.codebaseId);
  };
  const closeItems = (ids: readonly string[], side?: 0 | 1) =>
    follow(places.closeItems(ids, side));
  const trackers = useTrackerSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    tabs: places.tabs,
    shownIds: openSides.flatMap((side) => side?.itemId ?? []),
    openId: places.itemId,
    items: itemList,
    codebases: codebases.data,
    writings: ticketWritings,
    now,
    pinsOf: pinning.menuOf,
    onOpen: (id) => openItem(id, project?.id),
    onOpenWindow: (tabId) => openWindow({ tabId }),
    onClose: closeItems,
  });
  const pulls = usePullRequestSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    codebases: codebases.data,
    codebase: git.data ? codebase : undefined,
    branch: git.data?.branch,
    files: codeFiles,
    now,
    tabs: places.tabs,
    openId: places.itemId,
    onOpen: (id) => openItem(id, project?.id),
    onClose: closeItems,
    onTerminal: () => terminals.show(),
    linkedTo: trackers.linkedToPull,
  });
  // A step leads to nothing that is gone. What is in a project is known while it is on screen, where it is deleted too.
  places.forget(({ projectId, itemId }) => {
    if (projectId && projects.data && !list.some(({ id }) => id === projectId))
      return true;
    if (!itemId || listedAt(itemId) || changeTabAt(itemId) !== undefined)
      return false;
    if (projectId && projectId !== project?.id) return false;
    if (trackerTabAt(itemId)) return trackers.isGone(itemId);
    const pull = pullRequestTabAt(itemId);
    const codebaseId = pull?.codebaseId ?? codeTabAt(itemId)?.codebaseId;
    if (codebaseId) {
      const linked = codebases.data?.find(({ id }) => id === codebaseId);
      return (
        codebases.data !== undefined &&
        (!linked || (pull !== undefined && !linked.pullRequestsOf))
      );
    }
    const { data } = projectId ? ofProject : own;
    return data !== undefined && !data.some(({ id }) => id === itemId);
  });
  /** What is known of a side of the page, by the id of its tab on screen. Without one it has the home page. */
  const sideOf = (itemId?: string) => {
    const item = itemList.find(({ id }) => id === itemId);
    const listed = listedAt(itemId);
    const file = fileAt(itemId);
    const tracker = trackers.viewOf(itemId);
    const pull = pulls.viewOf(itemId);
    const isKnown =
      item !== undefined ||
      listed !== undefined ||
      file !== undefined ||
      tracker.isOpen ||
      pull.isOpen;
    return {
      itemId,
      item,
      listed,
      file,
      filePlace: project &&
        file && {
          workspaceId: workspace.id,
          projectId: project.id,
          id: file.codebaseId,
        },
      tracker,
      pull,
      isKnown,
      isHome: !isKnown && changeTabAt(itemId) === undefined,
      place: item && {
        workspaceId: workspace.id,
        projectId: project?.id ?? null,
        id: item.id,
      },
      hasDetails:
        (item && item.kind !== "scratch") || tracker.details !== undefined,
    };
  };
  /** The side in use, which the panels, the bars and the keys go along with. */
  const used = sideOf(places.itemId);
  const { item, listed, isHome, place, tracker, pull } = used;
  /** Home itself, and not the home page of a project. */
  const isOwnHome = !project && isHome;
  const lines = useChosenLines(codeFiles, file ? places.itemId : undefined);
  const agents = useAgentSpace({
    workspaceId: workspace.id,
    projectId: project?.id,
    projects: projects.data,
    now,
    open: {
      recordId: item?.id ?? tracker.recordId ?? null,
      codebaseId: codebase?.id ?? null,
      file:
        file && !file.commit && file.codebaseId === codebase?.id
          ? { path: file.path, lines: lines ? [lines[0], lines[1]] : null }
          : null,
      pullRequest: pull.open ?? null,
    },
    isShown: isOwnHome ? isActivityShown : isWorkShown,
    onShow: isOwnHome ? setActivityShown : setWorkShown,
    onOpen: (id, projectId) => openElsewhere(id, projectId),
  });
  const openId =
    used.isKnown || agents.viewOf(places.itemId).isOpen
      ? places.itemId
      : undefined;
  const isSplit = !isOwnHome && openSides[1] !== undefined;
  /** The two sides, the one in use first, so that a panel stays when the person only goes to the other one. */
  const both = [
    used,
    ...(isSplit ? [sideOf(openSides[at === 0 ? 1 : 0]?.itemId)] : []),
  ];
  const detailed = both.find(({ hasDetails }) => hasDetails);
  const hasDetails = detailed !== undefined;
  const beside = both.find(({ tracker }) => tracker.beside)?.tracker.beside;
  const areDetailsShown = hasDetails && isDetailsShown && !isWorkShown;
  // Nothing is created while the list it goes into cannot be read: the core would refuse it too.
  const canCreate = projects.data !== undefined;
  const blocked: readonly Listed[] = [
    ...(items.data ? [] : projectKinds),
    ...(ofPersonal.data ? [] : (["scratch"] as const)),
    ...(canCreate ? [] : (["project"] as const)),
  ];
  const newScratch = useCreateItem();
  const importing = useImportPage();
  const inApp = useOpenInApp(codeFiles);
  const opening = useOpenWindow();
  /** Opens another window, which begins in the project on screen unless something else is said. */
  const openWindow = (at: Partial<WindowStart>) => {
    // What is typed is there too.
    writings.saveAll();
    codeFiles.saveAll();
    ticketWritings.saveAll();
    opening.mutate({
      ...here,
      projectId: project?.id ?? null,
      tabId: null,
      codebaseId: null,
      ...at,
    });
  };
  const close = () => setDialog(undefined);
  const newKind = projectKinds.find((kind) => dialog === `new-${kind}`);
  /** The line of the cursor in the file on screen. */
  const lineHere = () =>
    places.itemId && file && isPlainFile(file)
      ? codeFiles.all().get(places.itemId)?.editor?.line()
      : undefined;
  /** Keeps where the person is in what is on screen, for when they come back. */
  const keepSpot = () => {
    places.keepLine(lineHere());
    keepScroll();
  };
  /** What is written is saved, and ends, wherever the person goes. */
  const leave = () => {
    writings.end();
    forgetMove();
    pinning.reset();
    copying.reset();
    importing.reset();
    opening.reset();
    keepSpot();
  };
  const goTo = (id?: string) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === places.projectId) return;
    leave();
    if (id) setRecent(keepRecentProject(workspace.id, recent, id));
    places.goTo(id);
  };
  const goHome = () => {
    leave();
    places.goHome();
  };
  /** Goes back or forward to where the person was. */
  const step = (by: -1 | 1) => {
    const to = by < 0 ? places.back : places.forward;
    if (!to) return;
    const { projectId, itemId, line } = to;
    leave();
    if (projectId && projectId !== places.projectId)
      setRecent(keepRecentProject(workspace.id, recent, projectId));
    comeBackTo(to, projectId === places.projectId ? places.sideFor(itemId) : 0);
    places.step(by);
    const code = codeTabAt(itemId);
    if (!code || !itemId || !projectId) return;
    openCodebase(code.codebaseId, projectId);
    // The cursor is where it was, unless the person went on to another line or closed the file.
    if (line && codeFiles.all().get(itemId)?.editor?.line() !== line)
      void codeFiles.goTo(
        { workspaceId: workspace.id, projectId, id: code.codebaseId },
        code.path,
        { line, at: [0, 0] },
      );
  };
  const closeProject = (id: string) => {
    // What is written in the one on screen goes on when another is closed.
    if (id !== project?.id) return void places.closeProject(id);
    leave();
    const next = places.closeProject(id);
    if (next) setRecent(keepRecentProject(workspace.id, recent, next));
  };
  /** Goes to an item, or to the page with all of a kind, on a side of the page or where `usePlaces` finds best. */
  const openItem = (id: string, projectId?: string, side?: 0 | 1) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === openId && (side ?? at) === at) return;
    leave();
    places.openItem(id, projectId, side);
    const code = codeTabAt(id);
    if (code) openCodebase(code.codebaseId);
  };
  /** Goes to what is in any project of the workspace, there, or to the home page of that. */
  const goElsewhere = ({ id, projectId }: Elsewhere) => {
    setAsked(undefined);
    endPresenting();
    if (projectId)
      setRecent(keepRecentProject(workspace.id, recent, projectId));
    if (id) return openItem(id, projectId);
    leave();
    places.goHomeOf(projectId);
  };
  /**
   * The same for what was pressed, which does not say where it leads: it asks before that is another project. Home is the
   * page of all projects, so nobody is asked there.
   */
  const openElsewhere = (id?: string, projectId?: string) => {
    const isOther = projectId !== undefined && projectId !== project?.id;
    if (isOther && !isOwnHome && list.some(({ id }) => id === projectId))
      setAsked({ id, projectId });
    else goElsewhere({ id, projectId });
  };
  const openRecent = ({ projectId, item }: RecentItem) =>
    openElsewhere(item.id, projectId ?? undefined);
  const openPin = ({ id, projectId, kind }: Pin) =>
    openElsewhere(
      kind === "tracker" ? trackerTabId({ trackerId: id }) : id,
      projectId ?? undefined,
    );
  const closeItem = (id: string, side: 0 | 1 = at) => {
    keepSpot();
    const isOnOther = openSides[side === 0 ? 1 : 0]?.tabs.includes(id) ?? false;
    // Only this one: another can be on screen, where the person goes on.
    const code = codeTabAt(id);
    if (code && !code.commit && !code.worktree) {
      // The file and what was changed in it are one text, which ends with the last of the two tabs.
      const file = codeTabId(code);
      const other = code.isChanges ? file : changesTabId(code);
      if (!isOnOther && !places.tabs.includes(other)) codeFiles.end(file);
    } else if (!code) writings.end(id);
    closeItems([id], side);
  };
  /** Goes to a side, without a change in what the two show. */
  const goToSide = (side: 0 | 1) => {
    if (!isSplit || side === at) return;
    keepSpot();
    places.goToSide(side);
    follow(openSides[side]?.itemId);
  };
  const otherSide = at === 0 ? 1 : 0;
  /** Shows something on the other side of the page, which is there from then on. */
  const openBeside = (id: string) => {
    leave();
    places.openBeside(id);
    follow(id);
    focusSide();
  };
  const moveAcross = (id: string, from: 0 | 1, beforeId?: string | null) => {
    leave();
    places.moveAcross(id, from, beforeId);
    follow(id);
    focusSide();
  };
  /** Home is no tab, so a side in no project has to keep something. */
  const canMoveAcross = isSplit || !!project || openSides[0].tabs.length > 1;
  const closeSide = (side: 0 | 1) => {
    leave();
    follow(places.closeSide(side));
    focusSide();
  };
  const createScratch = () => {
    if (newScratch.isPending || !personalId) return;
    newScratch.mutate(
      {
        workspaceId: personalId,
        projectId: null,
        id: newId(),
        folderId: null,
        details: emptyDetails(
          nextScratchName(ofPersonal.data ?? []),
          "scratch",
        ),
      },
      {
        onSuccess: ({ id }) => {
          if (workspace.isPersonal) return openItem(id);
          leave();
          onWorkspace(personalId, id);
        },
      },
    );
  };
  /** Asks for a file of HTML, makes a page of it and goes there. */
  const importPage = (folderId: string | null) => {
    if (importing.isPending) return;
    importing.mutate(
      { ...here, id: newId(), folderId },
      { onSuccess: (page) => page && openItem(page.id, project?.id) },
    );
  };
  const create = (what: Listed, folder?: Folder) => {
    if (what === "scratch") return createScratch();
    if (what === "page") return importPage(folder?.id ?? null);
    setNewIn(folder);
    setDialog(`new-${what}`);
  };
  /** Creates a copy of an item right after it, and goes there. */
  const copy = (item: ItemSummary) => {
    if (copying.isPending) return;
    const { id, kind, folderId, title } = item;
    const writing = writings.all().get(id);
    const isScratch = kind === "scratch";
    const beside = idsIn(folderList, itemList, folderId, isScratch);
    const beforeId = beside[beside.indexOf(id) + 1] ?? null;
    copying.mutate(
      {
        from: { ...here, id },
        typed: writing && detailsOf(writing.draft, writing.saved.title),
        id: newId(),
        title: isScratch
          ? nextScratchName(itemList)
          : copyName(title, itemList),
        folderId,
      },
      {
        onSuccess: (created) => {
          openItem(created.id, project?.id);
          if (beforeId) {
            const what = { type: "item", id: created.id } as const;
            move(
              { ...what, name: created.details.title, from: folderId },
              { to: folderId, beforeId },
            );
          }
        },
      },
    );
  };
  const chosen = itemList.find(({ id }) => id === chosenId);
  const present = (id: string, pageId?: string) => {
    openItem(id, project?.id);
    setPresentedPage(pageId);
    setPresentedId(id);
  };
  /** Opens the menu of the open item beside the pointer, on its page. A part of it with a menu of its own opens that one. */
  const openMenu = (event: MouseEvent) => {
    if (!place || event.defaultPrevented || hasOwnMenu(event.nativeEvent))
      return;
    event.preventDefault();
    setMenuAt({ x: event.clientX, y: event.clientY });
  };
  const doWithItem = (task: ItemTask, item: ItemSummary) => {
    if (task === "copy") return copy(item);
    if (task === "present") return present(item.id);
    if (task === "openBeside") return openBeside(item.id);
    setChosenId(item.id);
    setDialog(`${task}-item`);
  };
  const showAll = (what: Listed) =>
    openItem(listId(what), what === "project" ? undefined : project?.id);

  const isPresenting = place !== undefined && presentedId === place.id;
  const isCopying = place !== undefined && copiedId === place.id;
  const isCovered =
    dialog !== undefined ||
    searchFor !== undefined ||
    task !== undefined ||
    unlinked !== undefined ||
    newCode !== undefined ||
    renamedCode !== undefined ||
    deletedCode !== undefined ||
    other !== undefined ||
    trackers.isCovered ||
    pulls.isCovered ||
    agents.isCovered ||
    isPresenting;
  const changeFolders = (
    codebaseId: string,
    change: (open: ReadonlySet<string>) => ReadonlySet<string>,
  ) =>
    setOpenFolders((all) => {
      const before = all[codebaseId] ?? new Set();
      const open = change(before);
      return open === before ? all : { ...all, [codebaseId]: open };
    });
  /** Follows a file or a folder of a codebase that has another way now, with its tabs and the folders that are open. */
  const moveCode = (codebaseId: string, from: string, to: string) => {
    places.renameItems((id) => {
      const tab = ownFileAt(id, codebaseId);
      if (!tab) return id;
      const moved = { codebaseId, path: movedPath(tab.path, from, to) };
      return tab.isChanges ? changesTabId(moved) : codeTabId(moved);
    });
    codeFiles.dropFiles(codebaseId, (path) => isWithin(path, from));
    changeFolders(
      codebaseId,
      (open) => new Set([...open].map((path) => movedPath(path, from, to))),
    );
    setNewEntry({ path: to });
  };
  /** Closes what is open of files and folders that went to the Trash. */
  const forgetCode = (codebaseId: string, gone: readonly string[]) => {
    const isGone = (path: string) =>
      gone.some((entry) => isWithin(path, entry));
    keepSpot();
    follow(
      places.closeGone((id) => {
        const tab = ownFileAt(id, codebaseId);
        return tab !== undefined && isGone(tab.path);
      }),
    );
    codeFiles.dropFiles(codebaseId, isGone);
    changeFolders(
      codebaseId,
      (open) => new Set([...open].filter((path) => !isGone(path))),
    );
  };
  /** Looks for something, or shows where code is linked when it is in that and there is none. */
  const search = (kind: SearchKind) => {
    if (isOfCode(kind)) {
      if (!project) return;
      if (!codebase) return showLeft("code");
    }
    // What is typed is found too.
    writings.saveAll();
    codeFiles.saveAll();
    ticketWritings.saveAll();
    setSearchFor(kind);
  };
  const openFound = ({ id, projectId, what }: FoundRecord) => {
    setSearchFor(undefined);
    const at = projectId ?? undefined;
    if (what.type === "project") return openElsewhere(undefined, id);
    if (what.type === "item") return openElsewhere(id, at);
    const tracker =
      what.type === "ticket"
        ? { trackerId: what.trackerId, ticketId: id }
        : { trackerId: id };
    openElsewhere(trackerTabId(tracker), at);
  };
  /** The tab with that id, as far as it is known by now. */
  const tabOf = (id: string): Tab | undefined => {
    const known = trackers.tab(id) ?? pulls.tab(id) ?? agents.tab(id);
    if (known) return known;
    const what = listedAt(id);
    if (what)
      return {
        id,
        icon: <ListedIcon what={what} />,
        title: listWords(what).many,
      };
    const code = codeTabAt(id);
    if (code) {
      const its = codebaseOf(id);
      return its
        ? {
            id,
            icon: <FileIcon name={nameOf(code.path)} />,
            title: `${codeTitle(
              code.path,
              places.tabs.flatMap((id) => {
                const other = codeTabAt(id);
                return other?.codebaseId === code.codebaseId ? other.path : [];
              }),
            )}${code.isChanges ? ", changes" : code.commit ? `, ${shortHash(code.commit)}` : code.worktree ? `, ${code.worktree.name}` : ""}`,
            // With one codebase there is nothing to tell apart.
            of: codebases.data!.length > 1 ? codebaseName(its) : undefined,
            change:
              code.codebaseId === codebase?.id && !code.commit && !code.worktree
                ? namesColour(colours, ignored, code.path)
                : undefined,
          }
        : undefined;
    }
    const open = itemList.find((other) => other.id === id);
    return (
      open && {
        id,
        icon: <ListedIcon what={open.kind} />,
        title: open.title,
        isDocument: open.kind === "document",
      }
    );
  };
  const tabsOf = (side: 0 | 1) =>
    openSides[side]?.tabs.flatMap((id) => tabOf(id) ?? []) ?? [];
  /** Goes to the tab beside the one on screen, around the ends. The home page is the first of the first side. */
  const stepTab = (by: -1 | 1) => {
    const ids: (string | undefined)[] = tabsOf(at).map(({ id }) => id);
    if (at === 0) ids.unshift(undefined);
    const next = ids.at((ids.indexOf(openId) + by) % ids.length);
    if (next) openItem(next, project?.id, at);
    else goHome();
  };
  /** The same for the projects. Home has no tab, and is before the first. */
  const stepProject = (by: -1 | 1) => {
    if (openProjects.length === 0) return;
    const at = openProjects.findIndex(({ id }) => id === project?.id);
    const next = at < 0 && by < 0 ? -1 : (at + by) % openProjects.length;
    goTo(openProjects.at(next)!.id);
  };
  /** Hides every panel, or shows the ones again that were there before. */
  const switchPanels = () => {
    const now = {
      left,
      isDetails: areDetailsShown,
      isActivity: Boolean(agents.panel),
      isTerminal: terminal.isShown,
      isGit: Boolean(isGitShown),
    };
    const isAny = Object.values(now).some(Boolean);
    const next = isAny ? noPanels : hidden;
    if (isAny) setHidden(now);
    showLeft(next.left);
    if (hasDetails) setDetailsShown(next.isDetails);
    (isOwnHome ? setActivityShown : setWorkShown)(next.isActivity);
    if (next.isTerminal) terminals.show();
    else terminals.hide();
    setGitOpen(next.isGit);
  };
  const keys: KeyActions = {
    searchAll: () => search("all"),
    findFile: () => search("files"),
    findInCode: () => search("lines"),
    back: () => step(-1),
    forward: () => step(1),
    home: () => (project ? goTo() : goHome()),
    new: () => {
      if (tracker.onNew) return void tracker.onNew();
      showLeft("contents");
      setNewOpen(true);
    },
    newScratch: () => {
      if (!blocked.includes("scratch")) createScratch();
    },
    settings: () => setSettingsOpen(true),
    keymap: () => setDialog("keymap"),
    nextProject: () => stepProject(1),
    previousProject: () => stepProject(-1),
    showContents: () => switchLeft("contents"),
    showTerminal: () =>
      terminals.hasFocus() ? terminals.hide() : terminals.show(),
    hidePanels: switchPanels,
    // Home has no tabs, and where none can be closed the key closes the window.
    ...(!isOwnHome && {
      nextTab: () => stepTab(1),
      previousTab: () => stepTab(-1),
    }),
    ...((project || openId) && {
      openWindow: () => openWindow({ tabId: openId ?? null }),
    }),
    ...(openId
      ? { closeTab: () => closeItem(openId) }
      : isSplit && { closeTab: () => closeSide(at) }),
    ...(openId && {
      splitTab: () => openBeside(openId),
      ...(canMoveAcross && { moveTab: () => moveAcross(openId, at) }),
    }),
    ...(isSplit && {
      otherSide: () => {
        goToSide(otherSide);
        writeIn(otherSide);
      },
      closeSplit: () => closeSide(otherSide),
    }),
    ...(item?.kind === "document" && { present: () => present(item.id) }),
    ...(project && {
      closeProject: () => closeProject(project.id),
      showTrackers: () => switchLeft("trackers"),
      showCode: () => switchLeft("code"),
    }),
    ...(project &&
      git.data && {
        showCommit: () => switchLeft("commit"),
        commit: () => showLeft("commit"),
        showPullRequests: () => switchLeft("pull requests"),
        showGit: switchGit,
      }),
  };
  const isBehind = isCovered || isCopying;
  useKeys(
    isBehind
      ? Object.fromEntries(Object.keys(keys).map((id) => [id, undefined]))
      : keys,
  );
  // Nothing has to be saved by hand, but whoever writes code presses it all the same, also in a dialog.
  useKeys(
    {
      save: () => {
        writings.saveAll();
        codeFiles.saveAll();
        ticketWritings.saveAll();
      },
    },
    { isInDialog: true },
  );

  const colour = project?.colour;
  useLayoutEffect(() => {
    showProjectColour(colour);
    return () => showProjectColour();
  }, [colour]);

  // The system names the window by it, such as in the menu "Window".
  const whereName = project?.details.name ?? "Home";
  const tabTitle = openId && tabOf(openId)?.title;
  const title = tabTitle ? `${whereName} – ${tabTitle}` : whereName;
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = "Strander";
    };
  }, [title]);

  // Another window can delete the project that is on screen here, and it can be gone since the last launch.
  const seenId = useRef<string>(undefined);
  const leaveDeleted = useEffectEvent((id: string) => {
    writings.drop(id);
    codeFiles.drop(id);
    ticketWritings.drop(id);
    places.closeProject(id);
  });
  const isRead = projects.data !== undefined;
  const wantedId = places.projectId;
  const isThere = project !== undefined;
  const wasOpen = places.wasOpen(wantedId);
  useEffect(() => {
    if (isThere) seenId.current = wantedId;
    else if (isRead && wantedId && (seenId.current === wantedId || wasOpen))
      leaveDeleted(wantedId);
  }, [isRead, isThere, wantedId, wasOpen]);

  const show = useEffectEvent((shown: Shown) => {
    if (shown.is === "agents") {
      (isOwnHome ? setActivityShown : setWorkShown)(true);
      return onShown();
    }
    // The reminders are in Personal alone, whose frame takes the place of this one and shows them.
    if (!workspace.isPersonal) return personalId && onWorkspace(personalId);
    leave();
    places.goHomeOf();
  });
  useEffect(() => {
    if (shown) show(shown);
  }, [shown]);

  const codebaseId = codebase?.id;
  const startName = codebase && codebaseName(codebase);
  const projectId = project?.id;
  useEffect(() => {
    terminals.startIn(
      projectId && codebaseId && startName
        ? {
            codebase: { workspaceId: workspace.id, projectId, id: codebaseId },
            name: startName,
          }
        : undefined,
    );
    return () => terminals.startIn();
  }, [terminals, workspace.id, projectId, codebaseId, startName]);

  const sideNames = ["at the left", "at the right"] as const;
  /** One side of the page: its tabs, and what is open in it. */
  const drawSide = (side: 0 | 1) => {
    const isUsed = isOwnHome || side === at;
    const {
      itemId,
      item,
      listed,
      file,
      filePlace,
      tracker,
      pull,
      place,
      isHome,
    } = isUsed ? used : both[1];
    const tabId = isUsed ? openId : both[1].isHome ? undefined : itemId;
    const isFileShown = item !== undefined && filesOf[side] === item.id;
    return (
      <div
        key={side}
        role={isSplit ? "region" : undefined}
        aria-label={isSplit ? sideNames[side] : undefined}
        data-side-of-page={side}
        className={styles.panel}
        style={{ flexGrow: isSplit ? `var(${SHARES[side]})` : 1 }}
        onPointerDownCapture={() => goToSide(side)}
        onKeyDownCapture={() => goToSide(side)}
        onFocusCapture={() => {
          if (isTabbing()) goToSide(side);
        }}
      >
        {!isOwnHome && (
          <header className={styles.tabs}>
            <Tabs
              tabs={tabsOf(side)}
              openId={tabId}
              label={isSplit ? `Tabs ${sideNames[side]}` : "Tabs"}
              isIdle={isSplit && !isUsed}
              isSplit={isSplit}
              onHome={side === 0 ? goHome : undefined}
              onOpen={(id) => openItem(id, project?.id, side)}
              onClose={(id) => closeItem(id, side)}
              onOpenWindow={(tabId) => openWindow({ tabId })}
              onMove={(id, beforeId) => places.moveItem(id, side, beforeId)}
              onPresent={present}
              onOpenBeside={openBeside}
              onMoveAcross={
                canMoveAcross ? (id) => moveAcross(id, side) : undefined
              }
              onCloseSplit={() => closeSide(otherSide)}
              dropAt={(id, point, row) =>
                canMoveAcross
                  ? dropAcross(
                      row,
                      id,
                      point,
                      side,
                      tabsOf(side === 0 ? 1 : 0).map(({ id }) => id),
                      (beforeId) => moveAcross(id, side, beforeId),
                    )
                  : undefined
              }
            />
            <span
              className={styles.actions}
              onMouseDownCapture={dropRepeatedClick}
              onClickCapture={dropRepeatedClick}
            >
              {file && itemId && !file.isChanges && !file.commit && (
                <FileState id={itemId} files={codeFiles} />
              )}
              {file &&
                !file.commit &&
                file.codebaseId === codebase?.id &&
                (file.isChanges
                  ? colours.get(file.path) !== "removed" && (
                      <IconButton
                        icon="code"
                        label="Open the file"
                        onPress={() => openFile(file.path)}
                      />
                    )
                  : colours.has(file.path) && (
                      <IconButton
                        icon="diff"
                        label="Show diff"
                        onPress={() => openChanges(file.path)}
                      />
                    ))}
              {file &&
                itemId &&
                !file.isChanges &&
                !file.commit &&
                !file.worktree && (
                  <FileMenu
                    onOpenIn={(app) => inApp.mutate({ id: itemId!, app })}
                  >
                    {isInHead(file) && (
                      <BlameItem id={itemId} files={codeFiles} />
                    )}
                  </FileMenu>
                )}
              {place && item && (
                <ItemActions
                  key={place.id}
                  id={place.id}
                  writings={writings}
                  onMove={
                    item.kind !== "scratch"
                      ? () =>
                          setTask({
                            do: "move",
                            what: itemToMove(item),
                          })
                      : undefined
                  }
                  onDelete={() => doWithItem("delete", item)}
                  pins={pinning.menuOf(item.id)}
                  onPresent={
                    item.kind === "document"
                      ? () => present(item.id)
                      : undefined
                  }
                  onCopyOut={
                    item.kind === "document"
                      ? () => setCopiedId(item.id)
                      : item.kind === "page"
                        ? () => savePage.mutate(place!)
                        : undefined
                  }
                  file={
                    item.kind === "page"
                      ? {
                          isShown: isFileShown,
                          onToggle: () =>
                            setFilesOf({
                              ...filesOf,
                              [side]: isFileShown ? undefined : item.id,
                            }),
                        }
                      : undefined
                  }
                  menuAt={isUsed ? menuAt : undefined}
                  onMenuClose={() => setMenuAt(undefined)}
                />
              )}
            </span>
          </header>
        )}
        {file && itemId && (
          <FilePath
            codebase={codebaseName(codebaseOf(itemId)!)}
            path={file.path}
          />
        )}
        <div
          ref={contentRefs[side]}
          tabIndex={-1}
          className={styles.content}
          onContextMenu={openMenu}
        >
          {isUsed && projects.error && (
            <div className={styles.failure}>
              <Banner onRetry={() => void projects.refetch()}>
                {errorWords(projects.error)}
              </Banner>
            </div>
          )}
          {isUsed && moveError && (
            <div className={styles.failure}>
              <Banner>{errorWords(moveError)}</Banner>
            </div>
          )}
          {isUsed && pinning.error && (
            <div className={styles.failure}>
              <Banner>{errorWords(pinning.error)}</Banner>
            </div>
          )}
          {isUsed && copying.error && (
            <div className={styles.failure}>
              <Banner>{errorWords(copying.error)}</Banner>
            </div>
          )}
          {savePage.error && savePage.variables.id === place?.id && (
            <div className={styles.failure}>
              <Banner>{errorWords(savePage.error)}</Banner>
            </div>
          )}
          {inApp.error && inApp.variables.id === itemId && (
            <div className={styles.failure}>
              <Banner>{errorWords(inApp.error)}</Banner>
            </div>
          )}
          {isUsed && opening.error && (
            <div className={styles.failure}>
              <Banner>{errorWords(opening.error)}</Banner>
            </div>
          )}
          {isUsed && importing.error && (
            <div className={styles.failure}>
              <Banner onRetry={() => importPage(importing.variables.folderId)}>
                {errorWords(importing.error)}
              </Banner>
            </div>
          )}
          {isUsed && newScratch.error && (
            <div className={styles.failure}>
              <Banner onRetry={createScratch}>
                {errorWords(newScratch.error)}
              </Banner>
            </div>
          )}
          {place && item?.kind === "canvas" && (
            <CanvasPage
              key={place.id}
              place={place}
              items={itemList}
              writings={writings}
              onOpen={(id) => openItem(id, project?.id)}
              onPresent={(pageId) => present(place.id, pageId)}
            />
          )}
          {place && item?.kind === "page" && (
            <PageTab
              key={place.id}
              place={place}
              isFileShown={isFileShown}
              writings={writings}
            />
          )}
          {place && item && item.kind !== "canvas" && item.kind !== "page" && (
            <ItemLinks
              key={place.id}
              place={place}
              codebases={project ? codebases.data : undefined}
              writings={writings}
              onOpenFile={openLinkedFile}
              onOpenRecord={openFound}
            >
              <ItemPage place={place} writings={writings} />
            </ItemLinks>
          )}
          {file?.commit && filePlace && (
            <CommitFilePage
              key={itemId}
              codebase={filePlace}
              commit={file.commit}
              path={file.path}
            />
          )}
          {file?.worktree && filePlace && (
            <WorktreeFilePage
              key={itemId}
              codebase={filePlace}
              worktree={file.worktree}
              path={file.path}
            />
          )}
          {file &&
            filePlace &&
            !file.isChanges &&
            !file.commit &&
            !file.worktree && (
              <FilePage
                key={itemId}
                codebase={filePlace}
                path={file.path}
                files={codeFiles}
                onShowDiff={() =>
                  openItem(changesTabId(file), filePlace.projectId)
                }
                onShowCommit={(commit) => showCommit(filePlace.id, commit)}
                onOpenIn={(app) => inApp.mutate({ id: itemId!, app })}
              />
            )}
          {file && filePlace && file.isChanges && (
            <ChangesPage
              key={itemId}
              codebase={filePlace}
              path={file.path}
              files={codeFiles}
              onOpen={() => openItem(codeTabId(file), filePlace.projectId)}
            />
          )}
          {tracker.page}
          {pull.page}
          {agents.viewOf(itemId).page}
          {listed && (
            <AllOf
              key={`${project?.id} ${listed}`}
              what={listed}
              projects={projects.data}
              items={items.data}
              folders={folderList}
              now={now}
              onOpenProject={goTo}
              onOpenItem={(id) => openItem(id, project?.id)}
              onCreate={create}
            />
          )}
          {project && isHome && (
            <ProjectHome
              key={project.id}
              project={project}
              now={now}
              onOpenPin={openPin}
            >
              {trackers.list}
              <ItemList
                kinds={projectKinds}
                items={items.data}
                error={items.error}
                now={now}
                onOpen={(id) => openItem(id, project.id)}
                onCreate={create}
                onShowAll={showAll}
                onRetry={() => void items.refetch()}
              />
            </ProjectHome>
          )}
          {isOwnHome && (
            <Home
              workspace={workspace}
              now={now}
              projects={projects.data && byRecent}
              items={own.data}
              captured={captured}
              onCapture={setCaptured}
              sought={shown?.is === "reminders" ? shown : undefined}
              onFound={onShown}
              onOpen={openRecent}
              onOpenPin={openPin}
              onOpenProject={goTo}
              onOpenProjectWindow={(projectId) => openWindow({ projectId })}
              onCreateProject={() => create("project")}
            />
          )}
        </div>
      </div>
    );
  };

  return agents.around(
    <div className={styles.window}>
      <TitleBar
        project={project}
        tabs={
          // The title bar names a project that is open alone, and Home has nothing to do with them.
          project &&
          openProjects.length > 1 && (
            <ProjectTabs
              projects={openProjects}
              openId={project.id}
              onGoTo={goTo}
              onClose={closeProject}
              onOpenWindow={(projectId) => openWindow({ projectId })}
              onMove={places.moveProject}
            />
          )
        }
      >
        <Toolbar
          project={project}
          open={openProjects}
          recent={byRecent
            .filter((other) => !openProjects.includes(other))
            .slice(0, RECENT)}
          onGoTo={goTo}
          onBack={places.back && (() => step(-1))}
          onForward={places.forward && (() => step(1))}
          onHome={() => (project ? goTo() : goHome())}
          onSearch={() => search("all")}
          onCloseProject={() => project && closeProject(project.id)}
          onOpenWindow={() => openWindow({})}
          onShowAll={() => showAll("project")}
          onProjectSettings={() => setDialog("project-settings")}
          onAccess={() => setDialog("ai-access")}
          onKeymap={() => setDialog("keymap")}
          isSettingsOpen={isSettingsOpen}
          onSettingsOpen={setSettingsOpen}
          agents={agents.pill}
        />
      </TitleBar>
      <div className={styles.middle}>
        <div className={styles.stripe}>
          <button
            type="button"
            aria-label="Contents"
            aria-pressed={left === "contents"}
            className={styles.switch}
            onClick={() => switchLeft("contents")}
          >
            <LargeIcon name="folder" />
          </button>
          {project && (
            <button
              type="button"
              aria-label="Trackers"
              aria-pressed={left === "trackers"}
              className={styles.switch}
              onClick={() => switchLeft("trackers")}
            >
              <LargeIcon name="tracker" />
            </button>
          )}
          {project && (
            <button
              type="button"
              aria-label="Code"
              aria-pressed={left === "code"}
              className={styles.switch}
              onClick={() => switchLeft("code")}
            >
              <LargeIcon name="code" />
            </button>
          )}
          {project && git.data && (
            <button
              type="button"
              aria-label="Commit"
              aria-pressed={left === "commit"}
              className={styles.switch}
              onClick={() => switchLeft("commit")}
            >
              <LargeIcon name="commit" />
            </button>
          )}
          {pulls.button(left === "pull requests", () =>
            switchLeft("pull requests"),
          )}
          <button
            type="button"
            aria-label="Terminal"
            aria-pressed={terminal.isShown}
            className={styles.switch}
            data-at="end"
            onClick={() =>
              terminal.isShown ? terminals.hide() : terminals.show()
            }
          >
            <LargeIcon name="terminal" />
          </button>
          {project && git.data && (
            <button
              type="button"
              aria-label="Git"
              aria-pressed={isGitShown}
              className={styles.switch}
              onClick={switchGit}
            >
              <LargeIcon name="branch" />
            </button>
          )}
        </div>
        <div
          className={styles.panels}
          style={
            {
              "--height-terminal": `${terminalHeight.size}px`,
              "--height-git": `${gitHeight.size}px`,
            } as CSSProperties
          }
        >
          <div
            className={styles.upper}
            style={
              {
                "--width-contents": `${contentsWidth.size}px`,
                "--width-details": `${detailsWidth.size}px`,
                "--width-ticket": `${ticketWidth.size}px`,
                "--width-activity": `${activityWidth.size}px`,
              } as CSSProperties
            }
          >
            {left === "trackers" && trackers.panel(() => showLeft())}
            {left === "code" && project && (
              <CodePanel
                key={project.id}
                workspaceId={workspace.id}
                projectId={project.id}
                codebases={codebases.data}
                error={codebases.error}
                onRetry={() => void codebases.refetch()}
                codebase={codebase}
                onCodebase={openCodebase}
                onOpenWindow={(codebaseId) => openWindow({ codebaseId })}
                openPath={
                  file?.codebaseId === codebase?.id && !file?.commit
                    ? file?.path
                    : undefined
                }
                onOpen={openFile}
                onCreate={setNewCode}
                onRename={setRenamedCode}
                onDelete={setDeletedCode}
                newEntry={newEntry}
                isAsking={
                  renamedCode !== undefined || deletedCode !== undefined
                }
                openFolders={openFolders}
                onOpenFolders={changeFolders}
                onLink={() => setDialog("link-codebase")}
                onUnlink={({ id }) => setUnlinkedId(id)}
                files={codeFiles}
                onCommit={() => showLeft("commit")}
                onFind={() => search("lines")}
                pulls={pulls.offer}
                onHide={() => showLeft()}
              />
            )}
            {left === "commit" && codebasePlace && git.data && (
              <CommitPanel
                key={codebasePlace.id}
                codebase={codebasePlace}
                state={git.data}
                files={codeFiles}
                draft={drafts[codebasePlace.id] ?? emptyDraft}
                onDraft={(draft) =>
                  setDrafts((all) => ({ ...all, [codebasePlace.id]: draft }))
                }
                openPath={
                  file?.isChanges && file.codebaseId === codebasePlace.id
                    ? file.path
                    : undefined
                }
                onOpen={openChanges}
                pulls={pulls.offer}
                onHide={() => showLeft()}
              />
            )}
            {left === "pull requests" && pulls.panel(() => showLeft())}
            {left === "contents" && (
              <Contents
                workspace={workspace}
                projectName={project?.details.name}
                key={here.projectId}
                items={items.data}
                folders={folders.data}
                openId={openId}
                openRows={rows.open}
                onOpenRows={rows.setOpen}
                onReveal={rows.reveal}
                error={folders.error ?? (project ? null : own.error)}
                onRetry={() => {
                  void folders.refetch();
                  if (own.error) void own.refetch();
                }}
                blocked={blocked}
                onHome={goHome}
                onOpen={(id) => openItem(id, project?.id)}
                onCreate={create}
                onTask={setTask}
                onItem={doWithItem}
                onMove={move}
                onSort={sort}
                pinsOf={pinning.menuOf}
                onHide={() => showLeft()}
                isNewOpen={isNewOpen}
                onNewOpen={setNewOpen}
                onAnnounce={() => setDialog("new-announcement")}
                onRemind={() => setDialog("new-reminder")}
              />
            )}
            <main
              className={styles.main}
              style={
                {
                  [SHARES[0]]: share.share,
                  [SHARES[1]]: 1 - share.share,
                } as CSSProperties
              }
            >
              {left && (
                <ResizeHandle
                  label={`Resize ${left}`}
                  side="left"
                  property="--width-contents"
                  {...contentsWidth}
                />
              )}
              {beside && (
                <ResizeHandle
                  label="Resize the open item"
                  side="right"
                  property="--width-ticket"
                  {...ticketWidth}
                />
              )}
              {areDetailsShown && (
                <ResizeHandle
                  label="Resize details"
                  side="right"
                  property="--width-details"
                  {...detailsWidth}
                />
              )}
              {agents.panel && (
                <ResizeHandle
                  label="Resize activity"
                  side="right"
                  property="--width-activity"
                  {...activityWidth}
                />
              )}
              {drawSide(0)}
              {isSplit && <SplitHandle {...share} />}
              {isSplit && drawSide(1)}
            </main>
            {beside}
            {areDetailsShown &&
              detailed.tracker.details?.(() => setDetailsShown(false))}
            {areDetailsShown &&
              detailed.item &&
              detailed.item.kind !== "scratch" && (
                <Details
                  key={detailed.item.id}
                  workspaceId={workspace.id}
                  projectId={project?.id ?? null}
                  item={detailed.item}
                  items={itemList}
                  onOpen={(id) => openItem(id, project?.id)}
                  onHide={() => setDetailsShown(false)}
                >
                  {trackers.linkedTo(detailed.item.id)}
                </Details>
              )}
            {agents.panel}
            {terminal.isShown && (
              <ResizeHandle
                label="Resize terminal"
                side="bottom"
                property="--height-terminal"
                {...terminalHeight}
              />
            )}
            {isGitShown && (
              <ResizeHandle
                label="Resize Git"
                side="bottom"
                property="--height-git"
                {...gitHeight}
              />
            )}
          </div>
          {terminal.isShown && <TerminalPanel terminals={terminals} />}
          {isGitShown && (
            <HistoryPanel
              key={codebasePlace.id}
              codebase={codebasePlace}
              readsWorktrees={codebase?.readsWorktrees ?? false}
              files={codeFiles}
              view={histories[codebasePlace.id] ?? wholeHistory}
              onView={(view) =>
                setHistories((all) => ({ ...all, [codebasePlace.id]: view }))
              }
              now={now}
              onOpen={openCommitFile}
              onOpenInWorktree={openWorktreeFile}
              onCreatePull={pulls.offer?.onCreate}
              onHide={() => setGitOpen(false)}
            />
          )}
        </div>
        <div className={styles.stripe} data-side="right">
          {hasDetails && (
            <button
              type="button"
              aria-label="Details"
              aria-pressed={areDetailsShown}
              className={styles.switch}
              onClick={() => {
                setDetailsShown(!areDetailsShown);
                setWorkShown(false);
              }}
            >
              <LargeIcon name="link" />
            </button>
          )}
          {agents.button}
          <WorkspaceMenu
            workspace={workspace}
            workspaces={workspaces}
            onOpen={(id) => {
              if (id === workspace.id) return;
              leave();
              onWorkspace(id);
            }}
            onRename={() => setDialog("rename-workspace")}
            onCreate={() => setDialog("new-workspace")}
          />
        </div>
      </div>
      <StatusBar
        workspace={workspace}
        projects={list}
        project={project}
        items={[...(own.data ?? []), ...(ofProject.data ?? [])]}
        item={item}
        within={
          item?.kind === "scratch"
            ? [listWords("scratch").many]
            : pathTo(folderList, item?.folderId).map(({ name }) => name)
        }
        list={listed && listWords(listed).many}
        way={
          file
            ? [
                codebaseName(codebaseOf(places.itemId!)!),
                ...file.path.split("/"),
              ]
            : (tracker.way ?? pull.way)
        }
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        now={now}
      />
      {isPresenting && (
        <ItemLinks
          place={place}
          codebases={project ? codebases.data : undefined}
          writings={writings}
          onOpenFile={(file, line) => {
            endPresenting();
            openLinkedFile(file, line);
          }}
          onOpenRecord={openFound}
        >
          <Presenting
            place={place}
            pageId={presentedPage}
            writings={writings}
            onEnd={endPresenting}
          />
        </ItemLinks>
      )}
      {isCopying && (
        <ItemLinks
          place={place}
          codebases={project ? codebases.data : undefined}
          writings={writings}
          onOpenFile={() => {}}
          onOpenRecord={() => {}}
        >
          <Copying
            place={place}
            writings={writings}
            onClose={() => setCopiedId(undefined)}
          />
        </ItemLinks>
      )}
      {dialog === "rename-workspace" && (
        <RenameWorkspace workspace={workspace} onClose={close} />
      )}
      {dialog === "new-workspace" && (
        <NewWorkspace
          onCreated={({ id }) => {
            leave();
            onWorkspace(id);
          }}
          onClose={close}
        />
      )}
      {dialog === "new-reminder" && personalId && (
        <NewReminder
          personalId={personalId}
          now={now}
          isThere={workspace.isPersonal}
          onClose={close}
        />
      )}
      {dialog === "new-project" && (
        <NewProject
          workspaceId={workspace.id}
          onCreated={({ id }) => {
            goTo(id);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "new-announcement" && (
        <NewAnnouncement
          place={here}
          page={`the home page of ${project?.details.name ?? workspace.name}`}
          onPosted={() => {
            goHome();
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "project-settings" && project && (
        <ProjectSettings
          project={project}
          onDeleted={() => {
            writings.drop(project.id);
            codeFiles.drop(project.id);
            ticketWritings.drop(project.id);
            closeProject(project.id);
            close();
          }}
          onClose={close}
        />
      )}
      {searchFor && (
        <SearchDialog
          place={here}
          placeName={project?.details.name ?? workspace.name}
          projectNames={
            project
              ? undefined
              : new Map(list.map(({ id, details }) => [id, details.name]))
          }
          code={
            codebase &&
            codebasePlace && {
              codebase: codebasePlace,
              name: codebaseName(codebase),
            }
          }
          kind={searchFor}
          onKind={setSearchFor}
          sought={sought}
          onSought={setSought}
          onOpenFile={(path, place) => {
            if (!codebasePlace) return;
            setSearchFor(undefined);
            openFile(path);
            const line = lineHere();
            // Within the file on screen it is another place too.
            if (
              place &&
              place.line !== line &&
              places.itemId ===
                codeTabId({ codebaseId: codebasePlace.id, path })
            ) {
              places.keepLine(line);
              places.goToLine();
            }
            void codeFiles.goTo(codebasePlace, path, place);
          }}
          onOpenRecord={openFound}
          onClose={() => setSearchFor(undefined)}
        />
      )}
      {dialog === "link-codebase" && project && (
        <LinkCodebase
          place={{ workspaceId: workspace.id, projectId: project.id }}
          onLinked={({ id }) => {
            openCodebase(id);
            close();
          }}
          onClose={close}
        />
      )}
      {newCode && codebase && codebasePlace && (
        <NewCode
          {...newCode}
          place={codebasePlace}
          codebase={codebase}
          onCreated={(path) => {
            flushSync(() => setNewCode(undefined));
            if (newCode.isFolder) {
              const way = foldersTo(`${path}/`);
              changeFolders(codebase.id, (open) => new Set([...open, ...way]));
              return setNewEntry({ path });
            }
            openFile(path);
            afterFocusReturns(() => void codeFiles.goTo(codebasePlace, path));
          }}
          onClose={() => setNewCode(undefined)}
        />
      )}
      {renamedCode && codebasePlace && (
        <RenameCode
          {...renamedCode}
          place={codebasePlace}
          files={codeFiles}
          onRenamed={(path) => {
            moveCode(codebasePlace.id, renamedCode.path, path);
            setRenamedCode(undefined);
          }}
          onClose={() => setRenamedCode(undefined)}
        />
      )}
      {deletedCode && codebasePlace && (
        <DeleteCode
          targets={deletedCode}
          place={codebasePlace}
          files={codeFiles}
          onDeleted={(paths) => forgetCode(codebasePlace.id, paths)}
          onClose={() => setDeletedCode(undefined)}
        />
      )}
      {unlinked && project && (
        <UnlinkCodebase
          place={{ workspaceId: workspace.id, projectId: project.id }}
          codebase={unlinked}
          onUnlinked={() => {
            codeFiles.drop(unlinked.id);
            pulls.closeOf(unlinked.id);
            closeItems(
              places.tabs.filter(
                (id) => codeTabAt(id)?.codebaseId === unlinked.id,
              ),
            );
            setUnlinkedId(undefined);
          }}
          onClose={() => setUnlinkedId(undefined)}
        />
      )}
      {asked && other && (
        <OtherProject
          project={other}
          onOpen={() => goElsewhere(asked)}
          onOpenWindow={() => {
            setAsked(undefined);
            openWindow({ projectId: other.id, tabId: asked.id ?? null });
          }}
          onClose={() => setAsked(undefined)}
        />
      )}
      {newKind && (
        <NewItem
          workspaceId={workspace.id}
          projectId={project?.id ?? null}
          kind={newKind}
          folder={newIn}
          onCreated={(created) => {
            openItem(created.id, project?.id);
            close();
          }}
          onClose={close}
        />
      )}
      {trackers.dialogs}
      {pulls.dialogs}
      {codebasePlace && git.data && (
        <GitKeys
          key={codebasePlace.id}
          codebase={codebasePlace}
          files={codeFiles}
          isCovered={isBehind}
          onStart={() => {
            if (left !== "code" && left !== "commit") showLeft("commit");
          }}
        />
      )}
      {dialog === "keymap" && <KeymapDialog onClose={close} />}
      {dialog === "ai-access" && <AccessDialog now={now} onClose={close} />}
      {task && (
        <FolderDialogs
          task={task}
          place={here}
          folders={folderList}
          onCreated={({ id, parentId }) =>
            rows.reveal(parentId ? [parentId, id] : [id])
          }
          onMove={move}
          onLeave={(what) =>
            writings.settle(itemsOf(folderList, itemList, what))
          }
          onMoved={(what) => {
            const ids = itemsOf(folderList, itemList, what);
            ids.forEach(writings.drop);
            closeItems(ids);
          }}
          onClose={() => setTask(undefined)}
        />
      )}
      {dialog === "rename-item" && chosen && (
        <RenameItem
          place={{ ...here, id: chosen.id }}
          item={chosen}
          writings={writings}
          onClose={close}
        />
      )}
      {dialog === "delete-item" && chosen && (
        <DeleteItem
          {...here}
          item={chosen}
          onDeleted={() => {
            writings.drop(chosen.id);
            closeItem(chosen.id);
            close();
          }}
          onClose={close}
        />
      )}
    </div>,
  );
}
