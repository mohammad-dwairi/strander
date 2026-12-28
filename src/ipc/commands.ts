import { invoke } from "@tauri-apps/api/core";
import type { Activity } from "./types/Activity";
import type { ActivityIn } from "./types/ActivityIn";
import type { AgentAccess } from "./types/AgentAccess";
import type { AgentApp } from "./types/AgentApp";
import type { AgentInPersonal } from "./types/AgentInPersonal";
import type { AgentDecision } from "./types/AgentDecision";
import type { AgentRef } from "./types/AgentRef";
import type { AgentsSince } from "./types/AgentsSince";
import type { AgentsState } from "./types/AgentsState";
import type { Announcement } from "./types/Announcement";
import type { AnnouncementChange } from "./types/AnnouncementChange";
import type { AnnouncementDeletion } from "./types/AnnouncementDeletion";
import type { AnnouncementsOfPlace } from "./types/AnnouncementsOfPlace";
import type { Answer } from "./types/Answer";
import type { AttachedFiles } from "./types/AttachedFiles";
import type { Board } from "./types/Board";
import type { Blame } from "./types/Blame";
import type { Branch } from "./types/Branch";
import type { BranchOfCodebase } from "./types/BranchOfCodebase";
import type { ChangedText } from "./types/ChangedText";
import type { ChangeRef } from "./types/ChangeRef";
import type { Codebase } from "./types/Codebase";
import type { CodebaseOfProject } from "./types/CodebaseOfProject";
import type { CodebasesOfProject } from "./types/CodebasesOfProject";
import type { CodeFile } from "./types/CodeFile";
import type { CodeFileChange } from "./types/CodeFileChange";
import type { CodeEntryName } from "./types/CodeEntryName";
import type { CodeEntryPlace } from "./types/CodeEntryPlace";
import type { NewCodeEntry } from "./types/NewCodeEntry";
import type { CodeFileForApp } from "./types/CodeFileForApp";
import type { InstalledApp } from "./types/InstalledApp";
import type { CodeFilePlaces } from "./types/CodeFilePlaces";
import type { CodeFileRead } from "./types/CodeFileRead";
import type { CodeFolder } from "./types/CodeFolder";
import type { CodeFolders } from "./types/CodeFolders";
import type { CodeSearch } from "./types/CodeSearch";
import type { ColumnName } from "./types/ColumnName";
import type { CommandError } from "./types/CommandError";
import type { CommentChange } from "./types/CommentChange";
import type { CommentDeletion } from "./types/CommentDeletion";
import type { CommitOfCodebase } from "./types/CommitOfCodebase";
import type { CommitRead } from "./types/CommitRead";
import type { Commits } from "./types/Commits";
import type { CommitsOfCodebase } from "./types/CommitsOfCodebase";
import type { CopyToSave } from "./types/CopyToSave";
import type { PagePlacing } from "./types/PagePlacing";
import type { PageToRun } from "./types/PageToRun";
import type { CommittedFile } from "./types/CommittedFile";
import type { CriterionChange } from "./types/CriterionChange";
import type { CriterionDeletion } from "./types/CriterionDeletion";
import type { FileOfCommit } from "./types/FileOfCommit";
import type { FileOfWorktree } from "./types/FileOfWorktree";
import type { FilesOfPullRequest } from "./types/FilesOfPullRequest";
import type { FileStates } from "./types/FileStates";
import type { FileStatesOfPullRequest } from "./types/FileStatesOfPullRequest";
import type { Folder } from "./types/Folder";
import type { FolderChange } from "./types/FolderChange";
import type { FolderDeletion } from "./types/FolderDeletion";
import type { FolderMove } from "./types/FolderMove";
import type { MoveElsewhere } from "./types/MoveElsewhere";
import type { FolderSort } from "./types/FolderSort";
import type { GitHubPlace } from "./types/GitHubPlace";
import type { FoundFiles } from "./types/FoundFiles";
import type { FoundLines } from "./types/FoundLines";
import type { FoundRecord } from "./types/FoundRecord";
import type { FoundRecords } from "./types/FoundRecords";
import type { PageToImport } from "./types/PageToImport";
import type { RecordOfWorkspace } from "./types/RecordOfWorkspace";
import type { RecordSearch } from "./types/RecordSearch";
import type { GitState } from "./types/GitState";
import type { Item } from "./types/Item";
import type { ItemChange } from "./types/ItemChange";
import type { ItemDeletion } from "./types/ItemDeletion";
import type { ItemLink } from "./types/ItemLink";
import type { ItemMove } from "./types/ItemMove";
import type { ItemOfPlace } from "./types/ItemOfPlace";
import type { ItemsOfPlace } from "./types/ItemsOfPlace";
import type { ItemSummary } from "./types/ItemSummary";
import type { LastSaved } from "./types/LastSaved";
import type { LinkedTicket } from "./types/LinkedTicket";
import type { NewAnnouncement } from "./types/NewAnnouncement";
import type { NewAttachments } from "./types/NewAttachments";
import type { NewBranch } from "./types/NewBranch";
import type { NewComment } from "./types/NewComment";
import type { NewCommit } from "./types/NewCommit";
import type { NewCriterion } from "./types/NewCriterion";
import type { NewFolder } from "./types/NewFolder";
import type { NewItem } from "./types/NewItem";
import type { NewProject } from "./types/NewProject";
import type { NewReminder } from "./types/NewReminder";
import type { NewReviewComment } from "./types/NewReviewComment";
import type { NewSprint } from "./types/NewSprint";
import type { NewTerminal } from "./types/NewTerminal";
import type { NewTicket } from "./types/NewTicket";
import type { NewTracker } from "./types/NewTracker";
import type { NewWorkspace } from "./types/NewWorkspace";
import type { NoticeChoices } from "./types/NoticeChoices";
import type { NotificationsState } from "./types/NotificationsState";
import type { NewsSince } from "./types/NewsSince";
import type { OneAttachment } from "./types/OneAttachment";
import type { OneTicket } from "./types/OneTicket";
import type { OneTracker } from "./types/OneTracker";
import type { OpenNow } from "./types/OpenNow";
import type { OpenTerminal } from "./types/OpenTerminal";
import type { PageLine } from "./types/PageLine";
import type { PageOfGitHub } from "./types/PageOfGitHub";
import type { Pin } from "./types/Pin";
import type { PinChoice } from "./types/PinChoice";
import type { PinsOfPlace } from "./types/PinsOfPlace";
import type { Project } from "./types/Project";
import type { ProjectChange } from "./types/ProjectChange";
import type { ProjectDeletion } from "./types/ProjectDeletion";
import type { ProjectsOfWorkspace } from "./types/ProjectsOfWorkspace";
import type { Pull } from "./types/Pull";
import type { PullRequestAccess } from "./types/PullRequestAccess";
import type { PullRequestStart } from "./types/PullRequestStart";
import type { PullRequestToCreate } from "./types/PullRequestToCreate";
import type { StartOfPullRequest } from "./types/StartOfPullRequest";
import type { PullRequestFiles } from "./types/PullRequestFiles";
import type { NewPullRequestLink } from "./types/NewPullRequestLink";
import type { NumbersOfPullRequests } from "./types/NumbersOfPullRequests";
import type { PullRequest } from "./types/PullRequest";
import type { PullRequestLink } from "./types/PullRequestLink";
import type { PullRequestOfCodebase } from "./types/PullRequestOfCodebase";
import type { PullRequestRead } from "./types/PullRequestRead";
import type { PullRequests } from "./types/PullRequests";
import type { RecentItem } from "./types/RecentItem";
import type { RecentItems } from "./types/RecentItems";
import type { Reminder } from "./types/Reminder";
import type { ReminderChange } from "./types/ReminderChange";
import type { ReminderDeletion } from "./types/ReminderDeletion";
import type { RemindersOfWorkspace } from "./types/RemindersOfWorkspace";
import type { Review } from "./types/Review";
import type { ReviewCommentChange } from "./types/ReviewCommentChange";
import type { ReviewCommentDeletion } from "./types/ReviewCommentDeletion";
import type { ReviewSummary } from "./types/ReviewSummary";
import type { ReviewToSend } from "./types/ReviewToSend";
import type { Rollback } from "./types/Rollback";
import type { SavedInWorkspace } from "./types/SavedInWorkspace";
import type { Sprint } from "./types/Sprint";
import type { SprintChange } from "./types/SprintChange";
import type { SprintDeletion } from "./types/SprintDeletion";
import type { SprintEnd } from "./types/SprintEnd";
import type { TerminalInput } from "./types/TerminalInput";
import type { TerminalSize } from "./types/TerminalSize";
import type { Ticket } from "./types/Ticket";
import type { TicketArrangement } from "./types/TicketArrangement";
import type { TicketChange } from "./types/TicketChange";
import type { TicketDeletion } from "./types/TicketDeletion";
import type { TicketLink } from "./types/TicketLink";
import type { TicketsOfItem } from "./types/TicketsOfItem";
import type { Tracker } from "./types/Tracker";
import type { TrackerChange } from "./types/TrackerChange";
import type { TrackerDeletion } from "./types/TrackerDeletion";
import type { TrackersOfProject } from "./types/TrackersOfProject";
import type { TrackerSummary } from "./types/TrackerSummary";
import type { Workspace } from "./types/Workspace";
import type { WorkspaceChange } from "./types/WorkspaceChange";
import type { Worktree } from "./types/Worktree";
import type { WorktreeAccess } from "./types/WorktreeAccess";
import type { WorktreeOfCodebase } from "./types/WorktreeOfCodebase";
import type { WindowNews } from "./types/WindowNews";
import type { WindowStart } from "./types/WindowStart";

/** Every command of the core, with what it takes and what it gives. */
export interface Commands {
  /** This and the others of a review keep it on this Mac, until `send_review`. */
  add_review_comment: { args: NewReviewComment; result: Review };
  change_review_comment: { args: ReviewCommentChange; result: Review };
  delete_review_comment: { args: ReviewCommentDeletion; result: Review };
  list_pins: { args: PinsOfPlace; result: Pin[] };
  read_review: { args: PullRequestOfCodebase; result: Review };
  link_pull_request: { args: NewPullRequestLink; result: Ticket };
  list_pull_requests_by_number: {
    args: NumbersOfPullRequests;
    result: PullRequest[];
  };
  list_tickets_of_pull_request: {
    args: PullRequestOfCodebase;
    result: LinkedTicket[];
  };
  set_pin: { args: PinChoice; result: null };
  unlink_pull_request: { args: PullRequestLink; result: Ticket };
  /** What a pull request of the checked-out branch would say. Nothing is written for it. */
  start_pull_request: { args: StartOfPullRequest; result: PullRequestStart };
  /** This and `send_review` write to GitHub. It gives the number. */
  create_pull_request: { args: PullRequestToCreate; result: number };
  /** It gives what is left to send, which is nothing. */
  send_review: { args: ReviewToSend; result: Review };
  write_review_summary: { args: ReviewSummary; result: Review };
  allow_pull_requests: { args: PullRequestAccess; result: Codebase };
  allow_worktrees: { args: WorktreeAccess; result: Codebase };
  attach_files: { args: NewAttachments; result: AttachedFiles | null };
  change_announcement: { args: AnnouncementChange; result: Announcement };
  change_folder: { args: FolderChange; result: Folder };
  change_item: { args: ItemChange; result: Item };
  change_project: { args: ProjectChange; result: Project };
  change_reminder: { args: ReminderChange; result: Reminder };
  change_workspace: { args: WorkspaceChange; result: Workspace };
  close_terminal: { args: OpenTerminal; result: null };
  commit_files: { args: NewCommit; result: null };
  create_announcement: { args: NewAnnouncement; result: Announcement };
  create_branch: { args: NewBranch; result: null };
  create_folder: { args: NewFolder; result: Folder };
  create_item: { args: NewItem; result: Item };
  create_project: { args: NewProject; result: Project };
  create_reminder: { args: NewReminder; result: Reminder };
  create_workspace: { args: NewWorkspace; result: Workspace };
  delete_announcement: { args: AnnouncementDeletion; result: null };
  delete_attachment: { args: OneAttachment; result: Ticket };
  delete_folder: { args: FolderDeletion; result: null };
  delete_item: { args: ItemDeletion; result: null };
  delete_project: { args: ProjectDeletion; result: null };
  delete_reminder: { args: ReminderDeletion; result: null };
  fetch_commits: { args: CodebaseOfProject; result: null };
  /** Whether each of them is there. */
  check_code_files: { args: CodeFilePlaces; result: boolean[] };
  create_code_entry: { args: NewCodeEntry; result: null };
  /** It stays in its folder, and never takes the place of another one. */
  rename_code_entry: { args: CodeEntryName; result: null };
  /** It goes to the Trash of the Mac. */
  delete_code_entry: { args: CodeEntryPlace; result: null };
  find_code_files: { args: CodeSearch; result: FoundFiles };
  find_code_lines: { args: CodeSearch; result: FoundLines };
  /** Where they are, or nothing without a remote. It stays on this Mac. */
  find_pull_requests: { args: CodebaseOfProject; result: GitHubPlace | null };
  /** What was written in the workspace or in one project of it. */
  find_records: { args: RecordSearch; result: FoundRecords };
  /** Asks the person for a file of HTML, and gives nothing when they choose none. */
  import_page: { args: PageToImport; result: Item | null };
  is_terminal_busy: { args: OpenTerminal; result: boolean };
  /** Asks the person for the folder, and gives nothing when they choose none. */
  link_codebase: { args: CodebaseOfProject; result: Codebase | null };
  link_items: { args: ItemLink; result: null };
  list_announcements: { args: AnnouncementsOfPlace; result: Announcement[] };
  /** The ones on this Mac that a file of a codebase can be opened in. */
  list_apps: { args: Record<string, never>; result: InstalledApp[] };
  list_branches: { args: CodebaseOfProject; result: Branch[] };
  /** As the repository names them. Nothing is read in them. */
  list_worktrees: { args: CodebaseOfProject; result: Worktree[] };
  list_commits: { args: CommitsOfCodebase; result: Commits };
  /** This and what reads one ask GitHub. */
  list_pull_requests: { args: CodebaseOfProject; result: PullRequests };
  list_pull_request_files: {
    args: FilesOfPullRequest;
    result: PullRequestFiles;
  };
  list_code_folders: { args: CodeFolders; result: CodeFolder[] };
  list_codebases: { args: CodebasesOfProject; result: Codebase[] };
  list_folders: { args: ItemsOfPlace; result: Folder[] };
  list_items: { args: ItemsOfPlace; result: ItemSummary[] };
  list_projects: { args: ProjectsOfWorkspace; result: Project[] };
  list_recent_items: { args: RecentItems; result: RecentItem[] };
  list_reminders: { args: RemindersOfWorkspace; result: Reminder[] };
  list_workspaces: { args: Record<string, never>; result: Workspace[] };
  /** What a link in a text names, or nothing when the workspace has no such record. */
  look_up_record: { args: RecordOfWorkspace; result: FoundRecord | null };
  move_folder: { args: FolderMove; result: null };
  move_elsewhere: { args: MoveElsewhere; result: null };
  open_attachment: { args: OneAttachment; result: null };
  /** In one of these apps. */
  open_code_file: { args: CodeFileForApp; result: null };
  /** In the person's browser. */
  open_gh_page: { args: Record<string, never>; result: null };
  open_on_github: { args: PageOfGitHub; result: null };
  pull_commits: { args: Pull; result: null };
  push_commits: { args: CodebaseOfProject; result: null };
  read_pull_request: { args: PullRequestOfCodebase; result: PullRequestRead };
  read_pull_request_file: {
    args: FileStatesOfPullRequest;
    result: FileStates;
  };
  read_worktree: { args: WorktreeOfCodebase; result: GitState };
  read_worktree_file: { args: FileOfWorktree; result: FileStates };
  read_blame: { args: FileOfCommit; result: Blame };
  read_commit: { args: CommitOfCodebase; result: CommitRead };
  read_commit_file: { args: FileOfCommit; result: FileStates };
  /** Nothing when the last commit has no such file. */
  read_committed_file: { args: CommittedFile; result: string | null };
  /** Nothing when it has no Git. */
  read_git_state: { args: CodebaseOfProject; result: GitState | null };
  rollback_files: { args: Rollback; result: null };
  /** Runs the code of a page in a view above the window, in the place of the one before. */
  run_page: { args: PageToRun; result: null };
  /** Follows the window, or hides the page while something is above it. */
  place_page: { args: PagePlacing; result: null };
  stop_page: { args: Record<string, never>; result: null };
  print_copy: { args: Record<string, never>; result: null };
  save_attachment: { args: OneAttachment; result: boolean };
  save_copy: { args: CopyToSave; result: boolean };
  sort_folder: { args: FolderSort; result: null };
  move_item: { args: ItemMove; result: null };
  open_terminal: { args: NewTerminal; result: null };
  /** Nothing when the file still is as the page has it. */
  read_code_file: { args: CodeFileRead; result: CodeFile | null };
  read_item: { args: ItemOfPlace; result: Item };
  read_last_saved: { args: SavedInWorkspace; result: LastSaved };
  /** Bytes, which come as a list of numbers when Tauri has to take its slower way. */
  read_terminal: { args: OpenTerminal; result: ArrayBuffer | number[] };
  resize_terminal: { args: TerminalSize; result: null };
  switch_branch: { args: BranchOfCodebase; result: null };
  unlink_codebase: { args: CodebaseOfProject; result: null };
  unlink_items: { args: ItemLink; result: null };
  write_code_file: { args: CodeFileChange; result: string };
  write_log: { args: PageLine; result: null };
  write_terminal: { args: TerminalInput; result: null };
  add_comment: { args: NewComment; result: Ticket };
  add_criterion: { args: NewCriterion; result: Ticket };
  arrange_ticket: { args: TicketArrangement; result: Ticket };
  change_comment: { args: CommentChange; result: Ticket };
  change_criterion: { args: CriterionChange; result: Ticket };
  change_sprint: { args: SprintChange; result: Sprint };
  change_ticket: { args: TicketChange; result: Ticket };
  change_tracker: { args: TrackerChange; result: Tracker };
  create_sprint: { args: NewSprint; result: Sprint };
  create_ticket: { args: NewTicket; result: Ticket };
  create_tracker: { args: NewTracker; result: Tracker };
  delete_comment: { args: CommentDeletion; result: Ticket };
  delete_criterion: { args: CriterionDeletion; result: Ticket };
  delete_sprint: { args: SprintDeletion; result: null };
  delete_ticket: { args: TicketDeletion; result: null };
  delete_tracker: { args: TrackerDeletion; result: null };
  finish_sprint: { args: SprintEnd; result: Sprint };
  link_ticket: { args: TicketLink; result: Ticket };
  list_linked_tickets: { args: TicketsOfItem; result: LinkedTicket[] };
  list_trackers: { args: TrackersOfProject; result: TrackerSummary[] };
  read_board: { args: OneTracker; result: Board };
  read_ticket: { args: OneTicket; result: Ticket };
  rename_column: { args: ColumnName; result: Tracker };
  start_sprint: { args: SprintChange; result: Sprint };
  answer_agent: { args: Answer; result: null };
  decide_agent: { args: AgentDecision; result: AgentsState };
  dismiss_agent: { args: AgentRef; result: null };
  allow_personal: { args: AgentInPersonal; result: AgentsState };
  forget_agent: { args: AgentApp; result: AgentsState };
  /** The last first. */
  list_activity: { args: ActivityIn; result: Activity[] };
  note_open: { args: OpenNow; result: null };
  /** Nothing when it changed no text. */
  read_change: { args: ChangeRef; result: ChangedText | null };
  turn_agent_access: { args: AgentAccess; result: AgentsState };
  undo_change: { args: ChangeRef; result: null };
  /** Waits until something is not as in the version that the page has, for half a minute at most. */
  watch_agents: { args: AgentsSince; result: AgentsState };
  /** Ends this window, or closes it as its button does when it is the last one. */
  end_window: { args: Record<string, never>; result: null };
  open_window: { args: WindowStart; result: null };
  /** Has the other windows read their records again. */
  tell_windows: { args: Record<string, never>; result: null };
  read_notifications: {
    args: Record<string, never>;
    result: NotificationsState;
  };
  /** Asks the system for its permission too, when that was not asked yet. */
  choose_notifications: { args: NoticeChoices; result: NotificationsState };
  /** Waits as `watch_agents` does. */
  watch_window: { args: NewsSince; result: WindowNews };
}

export type CommandName = keyof Commands;

/** The names in `Commands`, which a test compares with the core's own list. */
export const commandNames = Object.keys({
  add_review_comment: true,
  change_review_comment: true,
  delete_review_comment: true,
  list_pins: true,
  read_review: true,
  link_pull_request: true,
  list_pull_requests_by_number: true,
  list_tickets_of_pull_request: true,
  set_pin: true,
  unlink_pull_request: true,
  start_pull_request: true,
  create_pull_request: true,
  send_review: true,
  write_review_summary: true,
  allow_pull_requests: true,
  allow_worktrees: true,
  find_pull_requests: true,
  find_records: true,
  list_pull_requests: true,
  list_pull_request_files: true,
  open_code_file: true,
  open_gh_page: true,
  open_on_github: true,
  read_pull_request: true,
  read_pull_request_file: true,
  attach_files: true,
  change_announcement: true,
  change_folder: true,
  change_item: true,
  change_project: true,
  change_reminder: true,
  change_workspace: true,
  close_terminal: true,
  commit_files: true,
  create_announcement: true,
  create_branch: true,
  create_folder: true,
  create_item: true,
  create_project: true,
  create_reminder: true,
  create_workspace: true,
  delete_announcement: true,
  delete_attachment: true,
  delete_folder: true,
  delete_item: true,
  delete_project: true,
  delete_reminder: true,
  fetch_commits: true,
  check_code_files: true,
  create_code_entry: true,
  rename_code_entry: true,
  delete_code_entry: true,
  find_code_files: true,
  find_code_lines: true,
  import_page: true,
  is_terminal_busy: true,
  link_codebase: true,
  link_items: true,
  list_announcements: true,
  list_apps: true,
  list_branches: true,
  list_commits: true,
  list_worktrees: true,
  list_code_folders: true,
  list_codebases: true,
  list_folders: true,
  list_items: true,
  list_projects: true,
  list_recent_items: true,
  list_reminders: true,
  list_workspaces: true,
  look_up_record: true,
  move_folder: true,
  move_elsewhere: true,
  move_item: true,
  open_attachment: true,
  open_terminal: true,
  pull_commits: true,
  push_commits: true,
  read_code_file: true,
  read_blame: true,
  read_commit: true,
  read_worktree: true,
  read_worktree_file: true,
  read_commit_file: true,
  read_committed_file: true,
  read_git_state: true,
  read_item: true,
  read_last_saved: true,
  rollback_files: true,
  run_page: true,
  place_page: true,
  stop_page: true,
  print_copy: true,
  save_attachment: true,
  save_copy: true,
  sort_folder: true,
  read_terminal: true,
  resize_terminal: true,
  switch_branch: true,
  unlink_codebase: true,
  unlink_items: true,
  write_code_file: true,
  write_log: true,
  write_terminal: true,
  add_comment: true,
  add_criterion: true,
  arrange_ticket: true,
  change_comment: true,
  change_criterion: true,
  change_sprint: true,
  change_ticket: true,
  change_tracker: true,
  create_sprint: true,
  create_ticket: true,
  create_tracker: true,
  delete_comment: true,
  delete_criterion: true,
  delete_sprint: true,
  delete_ticket: true,
  delete_tracker: true,
  finish_sprint: true,
  link_ticket: true,
  list_linked_tickets: true,
  list_trackers: true,
  read_board: true,
  read_ticket: true,
  rename_column: true,
  start_sprint: true,
  answer_agent: true,
  decide_agent: true,
  dismiss_agent: true,
  allow_personal: true,
  forget_agent: true,
  list_activity: true,
  note_open: true,
  read_change: true,
  turn_agent_access: true,
  undo_change: true,
  watch_agents: true,
  end_window: true,
  open_window: true,
  tell_windows: true,
  read_notifications: true,
  choose_notifications: true,
  watch_window: true,
} satisfies Record<CommandName, true>);

/** The commands after which the other windows have nothing to read again. Code and Git they look at by themselves. */
const quiet =
  /^(check|end|fetch|find|is|list|look|note|open|place|print|read|resize|run|save|stop|tell|watch)_|_terminal$|_log$|_code_(file|entry)$/;

export const changesNothing = (name: CommandName) => quiet.test(name);

let hasOthers = false;

/** Says whether there are other windows, which are told of each change then. */
export function noteOtherWindows(areThere: boolean) {
  hasOthers = areThere;
}

/**
 * Calls a command of the core. A failed call rejects with a `CommandError`. Tauri refuses a command the window was
 * not granted with a text instead, which becomes an internal error, because the page never calls such a command.
 */
export async function call<Name extends CommandName>(
  name: Name,
  args: Commands[Name]["args"],
): Promise<Commands[Name]["result"]> {
  try {
    const result = await invoke<Commands[Name]["result"]>(name, { args });
    if (hasOthers && !changesNothing(name))
      invoke("tell_windows", { args: {} }).catch(() =>
        logError("The other windows could not be told of a change"),
      );
    return result;
  } catch (error) {
    throw isCommandError(error) ? error : internal(String(error));
  }
}

/** Whether the window fills the screen. An answer that does not come counts as no. */
export const isFullScreen = () =>
  invoke<unknown>("plugin:window|is_fullscreen").then(
    (isFull) => isFull === true,
    () => false,
  );

/** Lets the window fill the screen, as the Mac's green button does. */
export function enterFullScreen() {
  invoke("plugin:window|set_fullscreen", { value: true }).catch(() =>
    logError("The window could not fill the screen"),
  );
}

/** Gives the window its size and the Mac's own frame back. */
export function leaveFullScreen() {
  invoke("plugin:window|set_fullscreen", { value: false }).catch(() =>
    logError("The window could not leave full screen"),
  );
}

/** Closes the window as its own button does. On a Mac the app goes on without it. */
export function closeWindow() {
  invoke("plugin:window|close").catch(() =>
    logError("The window could not be closed"),
  );
}

/** Writes an error of the page to the log, never with what a person wrote. A line that cannot be written is lost. */
export function logError(message: string) {
  call("write_log", { level: "error", message: message.slice(0, 2000) }).catch(
    () => {},
  );
}

function isCommandError(error: unknown): error is CommandError {
  return (
    typeof error === "object" &&
    error !== null &&
    "kind" in error &&
    "code" in error
  );
}

function internal(message: string): CommandError {
  return { kind: "internal", code: "app.internal", message };
}
