import { invoke } from '@tauri-apps/api/core'

import type { Activity } from './types/activity'
import type { ActivityDuring } from './types/activity-during'
import type { AgentAccess } from './types/agent-access'
import type { AgentApp } from './types/agent-app'
import type { AgentDecision } from './types/agent-decision'
import type { AgentRef } from './types/agent-ref'
import type { AgentsSince } from './types/agents-since'
import type { AgentsState } from './types/agents-state'
import type { AiAccess } from './types/ai-access'
import type { Answer } from './types/answer'
import type { AnswerToSend } from './types/answer-to-send'
import type { AppsOfLinkedFile } from './types/apps-of-linked-file'
import type { AttachedFiles } from './types/attached-files'
import type { Blame } from './types/blame'
import type { Board } from './types/board'
import type { Branch } from './types/branch'
import type { BranchOfCodebase } from './types/branch-of-codebase'
import type { ChangeRef } from './types/change-ref'
import type { ChangedText } from './types/changed-text'
import type { ChosenFolder } from './types/chosen-folder'
import type { CodeEntryName } from './types/code-entry-name'
import type { CodeEntryPlace } from './types/code-entry-place'
import type { CodeFile } from './types/code-file'
import type { CodeFileChange } from './types/code-file-change'
import type { CodeFileForApp } from './types/code-file-for-app'
import type { CodeFilePlaces } from './types/code-file-places'
import type { CodeFileRead } from './types/code-file-read'
import type { CodeFolder } from './types/code-folder'
import type { CodeFolders } from './types/code-folders'
import type { CodeSearch } from './types/code-search'
import type { Codebase } from './types/codebase'
import type { CodebaseOfProject } from './types/codebase-of-project'
import type { ColumnName } from './types/column-name'
import type { CommandError } from './types/command-error'
import type { CommentChange } from './types/comment-change'
import type { CommentClosing } from './types/comment-closing'
import type { CommentDeletion } from './types/comment-deletion'
import type { CommitOfCodebase } from './types/commit-of-codebase'
import type { CommitOnGitHub } from './types/commit-on-github'
import type { CommitRead } from './types/commit-read'
import type { CommitToRead } from './types/commit-to-read'
import type { Commits } from './types/commits'
import type { CommitsOfCodebase } from './types/commits-of-codebase'
import type { CommittedFile } from './types/committed-file'
import type { CopyToSave } from './types/copy-to-save'
import type { CriterionChange } from './types/criterion-change'
import type { CriterionDeletion } from './types/criterion-deletion'
import type { DocumentComment } from './types/document-comment'
import type { FileOfCommit } from './types/file-of-commit'
import type { FileOfWorktree } from './types/file-of-worktree'
import type { FileStates } from './types/file-states'
import type { FileStatesOfPullRequest } from './types/file-states-of-pull-request'
import type { FilesOfPullRequest } from './types/files-of-pull-request'
import type { Folder } from './types/folder'
import type { FolderChange } from './types/folder-change'
import type { FolderDeletion } from './types/folder-deletion'
import type { FolderMove } from './types/folder-move'
import type { FolderSort } from './types/folder-sort'
import type { FoundFiles } from './types/found-files'
import type { FoundLines } from './types/found-lines'
import type { FoundRecord } from './types/found-record'
import type { FoundRecords } from './types/found-records'
import type { GitState } from './types/git-state'
import type { GitHubPlace } from './types/github-place'
import type { ImageOfPullRequest } from './types/image-of-pull-request'
import type { InstalledApp } from './types/installed-app'
import type { Item } from './types/item'
import type { ItemChange } from './types/item-change'
import type { ItemDeletion } from './types/item-deletion'
import type { ItemLink } from './types/item-link'
import type { ItemMove } from './types/item-move'
import type { ItemOfPlace } from './types/item-of-place'
import type { ItemSummary } from './types/item-summary'
import type { LastSaved } from './types/last-saved'
import type { LinkedEntryTo } from './types/linked-entry-to'
import type { LinkedFileFacts } from './types/linked-file-facts'
import type { LinkedFileForApp } from './types/linked-file-for-app'
import type { LinkedFilePlace } from './types/linked-file-place'
import type { LinkedFolder } from './types/linked-folder'
import type { LinkedFolderOfProject } from './types/linked-folder-of-project'
import type { LinkedFoldersOfProject } from './types/linked-folders-of-project'
import type { LinkedTicket } from './types/linked-ticket'
import type { MoveElsewhere } from './types/move-elsewhere'
import type { NewAttachments } from './types/new-attachments'
import type { NewBranch } from './types/new-branch'
import type { NewCodeEntry } from './types/new-code-entry'
import type { NewComment } from './types/new-comment'
import type { NewCommentAnswer } from './types/new-comment-answer'
import type { NewCommit } from './types/new-commit'
import type { NewCriterion } from './types/new-criterion'
import type { NewDocumentComment } from './types/new-document-comment'
import type { NewFolder } from './types/new-folder'
import type { NewItem } from './types/new-item'
import type { NewPinnedNote } from './types/new-pinned-note'
import type { NewProject } from './types/new-project'
import type { NewProjectsForAi } from './types/new-projects-for-ai'
import type { NewPullRequestLink } from './types/new-pull-request-link'
import type { NewQuestion } from './types/new-question'
import type { NewReminder } from './types/new-reminder'
import type { NewReviewComment } from './types/new-review-comment'
import type { NewSprint } from './types/new-sprint'
import type { NewTerminal } from './types/new-terminal'
import type { NewTicket } from './types/new-ticket'
import type { NewTracker } from './types/new-tracker'
import type { NewWorkspace } from './types/new-workspace'
import type { NewsSince } from './types/news-since'
import type { NoticeChoices } from './types/notice-choices'
import type { NotificationsState } from './types/notifications-state'
import type { NumbersOfPullRequests } from './types/numbers-of-pull-requests'
import type { OneAttachment } from './types/one-attachment'
import type { OneDocument } from './types/one-document'
import type { OneDocumentComment } from './types/one-document-comment'
import type { OnePlace } from './types/one-place'
import type { OneProject } from './types/one-project'
import type { OneQuestion } from './types/one-question'
import type { OneTicket } from './types/one-ticket'
import type { OneTracker } from './types/one-tracker'
import type { OneVersion } from './types/one-version'
import type { OneWorkspace } from './types/one-workspace'
import type { OpenNow } from './types/open-now'
import type { OpenTerminal } from './types/open-terminal'
import type { PageLine } from './types/page-line'
import type { PageOfGitHub } from './types/page-of-github'
import type { PageOfWeb } from './types/page-of-web'
import type { PagePlacing } from './types/page-placing'
import type { PageToImport } from './types/page-to-import'
import type { PageToRun } from './types/page-to-run'
import type { Pin } from './types/pin'
import type { PinChoice } from './types/pin-choice'
import type { PinnedNote } from './types/pinned-note'
import type { PinnedNoteChange } from './types/pinned-note-change'
import type { PinnedNoteDeletion } from './types/pinned-note-deletion'
import type { PlacesForAi } from './types/places-for-ai'
import type { Project } from './types/project'
import type { ProjectChange } from './types/project-change'
import type { ProjectDeletion } from './types/project-deletion'
import type { ProjectQuestion } from './types/project-question'
import type { Pull } from './types/pull'
import type { PullRequest } from './types/pull-request'
import type { PullRequestAccess } from './types/pull-request-access'
import type { PullRequestFiles } from './types/pull-request-files'
import type { PullRequestLink } from './types/pull-request-link'
import type { PullRequestOfCodebase } from './types/pull-request-of-codebase'
import type { PullRequestRead } from './types/pull-request-read'
import type { PullRequestStart } from './types/pull-request-start'
import type { PullRequestToCreate } from './types/pull-request-to-create'
import type { PullRequests } from './types/pull-requests'
import type { Pulse } from './types/pulse'
import type { PulseOf } from './types/pulse-of'
import type { QuestionChange } from './types/question-change'
import type { QuestionDecision } from './types/question-decision'
import type { QuestionsOfProject } from './types/questions-of-project'
import type { RecentItem } from './types/recent-item'
import type { RecentItems } from './types/recent-items'
import type { RecordOfWorkspace } from './types/record-of-workspace'
import type { RecordSearch } from './types/record-search'
import type { Reminder } from './types/reminder'
import type { ReminderChange } from './types/reminder-change'
import type { ReminderDeletion } from './types/reminder-deletion'
import type { Review } from './types/review'
import type { ReviewCommentChange } from './types/review-comment-change'
import type { ReviewCommentDeletion } from './types/review-comment-deletion'
import type { ReviewSummary } from './types/review-summary'
import type { ReviewToSend } from './types/review-to-send'
import type { Rollback } from './types/rollback'
import type { RunningProgram } from './types/running-program'
import type { Sprint } from './types/sprint'
import type { SprintChange } from './types/sprint-change'
import type { SprintDeletion } from './types/sprint-deletion'
import type { SprintEnd } from './types/sprint-end'
import type { StartOfPullRequest } from './types/start-of-pull-request'
import type { TerminalInput } from './types/terminal-input'
import type { TerminalSize } from './types/terminal-size'
import type { Ticket } from './types/ticket'
import type { TicketArrangement } from './types/ticket-arrangement'
import type { TicketChange } from './types/ticket-change'
import type { TicketDeletion } from './types/ticket-deletion'
import type { TicketLink } from './types/ticket-link'
import type { TicketsOfItem } from './types/tickets-of-item'
import type { TourOfPullRequest } from './types/tour-of-pull-request'
import type { Tracker } from './types/tracker'
import type { TrackerChange } from './types/tracker-change'
import type { TrackerDeletion } from './types/tracker-deletion'
import type { TrackerSummary } from './types/tracker-summary'
import type { UpdateState } from './types/update-state'
import type { VersionText } from './types/version-text'
import type { VersionToInstall } from './types/version-to-install'
import type { VersionToSave } from './types/version-to-save'
import type { Versions } from './types/versions'
import type { ViewedFile } from './types/viewed-file'
import type { ViewedMark } from './types/viewed-mark'
import type { WayBack } from './types/way-back'
import type { WindowNews } from './types/window-news'
import type { WindowOf } from './types/window-of'
import type { WindowSought } from './types/window-sought'
import type { WindowStart } from './types/window-start'
import type { Workspace } from './types/workspace'
import type { WorkspaceChange } from './types/workspace-change'
import type { Worktree } from './types/worktree'
import type { WorktreeAccess } from './types/worktree-access'
import type { WorktreeOfCodebase } from './types/worktree-of-codebase'

/** Every command of the core, with what it takes and what it gives. */
export interface Commands {
  /** This and the others of a review keep it on this Mac, until `send_review`. */
  add_review_comment: { args: NewReviewComment; result: Review }
  change_review_comment: { args: ReviewCommentChange; result: Review }
  delete_review_comment: { args: ReviewCommentDeletion; result: Review }
  list_pins: { args: OnePlace; result: Pin[] }
  read_review: { args: PullRequestOfCodebase; result: Review }
  link_pull_request: { args: NewPullRequestLink; result: Ticket }
  list_pull_requests_by_number: {
    args: NumbersOfPullRequests
    result: PullRequest[]
  }
  list_tickets_of_pull_request: {
    args: PullRequestOfCodebase
    result: LinkedTicket[]
  }
  set_pin: { args: PinChoice; result: null }
  unlink_pull_request: { args: PullRequestLink; result: Ticket }
  /** What a pull request of the checked-out branch would say. Nothing is written for it. */
  start_pull_request: { args: StartOfPullRequest; result: PullRequestStart }
  /** This, `send_answer` and `send_review` write to GitHub. It gives the number. */
  create_pull_request: { args: PullRequestToCreate; result: number }
  /** This one too, below a comment that is there. */
  send_answer: { args: AnswerToSend; result: null }
  /** So does this one: the mark of a file that the person is done with. */
  mark_file_viewed: { args: ViewedMark; result: null }
  list_tours_of_pull_request: { args: PullRequestOfCodebase; result: TourOfPullRequest[] }
  list_viewed_files: { args: PullRequestOfCodebase; result: ViewedFile[] }
  /** It gives what is left to send, which is nothing. */
  send_review: { args: ReviewToSend; result: Review }
  write_review_summary: { args: ReviewSummary; result: Review }
  allow_pull_requests: { args: PullRequestAccess; result: Codebase }
  allow_worktrees: { args: WorktreeAccess; result: Codebase }
  attach_files: { args: NewAttachments; result: AttachedFiles | null }
  change_pinned_note: { args: PinnedNoteChange; result: PinnedNote }
  change_folder: { args: FolderChange; result: Folder }
  change_item: { args: ItemChange; result: Item }
  change_project: { args: ProjectChange; result: Project }
  ask_question: { args: NewQuestion; result: ProjectQuestion }
  change_question: { args: QuestionChange; result: ProjectQuestion }
  decide_question: { args: QuestionDecision; result: ProjectQuestion }
  delete_question: { args: OneQuestion; result: null }
  list_questions: { args: QuestionsOfProject; result: ProjectQuestion[] }
  reopen_question: { args: OneQuestion; result: ProjectQuestion }
  change_reminder: { args: ReminderChange; result: Reminder }
  change_workspace: { args: WorkspaceChange; result: Workspace }
  close_terminal: { args: OpenTerminal; result: null }
  commit_files: { args: NewCommit; result: null }
  create_pinned_note: { args: NewPinnedNote; result: PinnedNote }
  create_branch: { args: NewBranch; result: null }
  create_folder: { args: NewFolder; result: Folder }
  create_item: { args: NewItem; result: Item }
  create_project: { args: NewProject; result: Project }
  create_reminder: { args: NewReminder; result: Reminder }
  create_workspace: { args: NewWorkspace; result: Workspace }
  delete_pinned_note: { args: PinnedNoteDeletion; result: null }
  delete_attachment: { args: OneAttachment; result: Ticket }
  delete_folder: { args: FolderDeletion; result: null }
  delete_item: { args: ItemDeletion; result: null }
  delete_project: { args: ProjectDeletion; result: null }
  delete_reminder: { args: ReminderDeletion; result: null }
  fetch_commits: { args: CodebaseOfProject; result: null }
  /** Whether each of them is there. */
  check_code_files: { args: CodeFilePlaces; result: boolean[] }
  create_code_entry: { args: NewCodeEntry; result: null }
  /** It stays in its folder, and never takes the place of another one. */
  rename_code_entry: { args: CodeEntryName; result: null }
  /** It goes to the Trash of the Mac. */
  delete_code_entry: { args: CodeEntryPlace; result: null }
  find_code_files: { args: CodeSearch; result: FoundFiles }
  find_code_lines: { args: CodeSearch; result: FoundLines }
  /** Where they are, or nothing without a remote. It stays on this Mac. */
  find_pull_requests: { args: CodebaseOfProject; result: GitHubPlace | null }
  /** What was written in the workspace or in one project of it. */
  find_records: { args: RecordSearch; result: FoundRecords }
  /** Shows it in the window that has it. Tells whether it is still open. */
  go_to_terminal: { args: OpenTerminal; result: boolean }
  /** Asks the person for a file of HTML, and gives nothing when they choose none. */
  import_page: { args: PageToImport; result: Item | null }
  /** Asks the person for the folder, and gives nothing when they choose none. */
  link_codebase: { args: CodebaseOfProject; result: Codebase | null }
  /** Gives nothing when the person chose no folder, and links none that has Git before they said as what. */
  link_folder: { args: LinkedFolderOfProject; result: ChosenFolder | null }
  link_chosen_folder: { args: LinkedFolderOfProject; result: LinkedFolder }
  link_chosen_codebase: { args: LinkedFolderOfProject; result: Codebase }
  list_linked_folders: { args: LinkedFoldersOfProject; result: LinkedFolder[] }
  unlink_folder: { args: LinkedFolderOfProject; result: null }
  /** Both give the way that it has where it is now. */
  move_linked_entry: { args: LinkedEntryTo; result: string }
  copy_linked_entry: { args: LinkedEntryTo; result: string }
  look_at_linked_file: { args: LinkedFilePlace; result: LinkedFileFacts }
  list_apps_of_linked_file: { args: LinkedFilePlace; result: AppsOfLinkedFile }
  open_linked_file: { args: LinkedFileForApp; result: null }
  read_linked_image: { args: LinkedFilePlace; result: ArrayBuffer | number[] }
  link_items: { args: ItemLink; result: null }
  list_pinned_notes: { args: OnePlace; result: PinnedNote[] }
  /** The ones on this Mac that a file of a codebase can be opened in. */
  list_apps: { args: Record<string, never>; result: InstalledApp[] }
  list_branches: { args: CodebaseOfProject; result: Branch[] }
  /** As the repository names them. Nothing is read in them. */
  list_worktrees: { args: CodebaseOfProject; result: Worktree[] }
  list_commits: { args: CommitsOfCodebase; result: Commits }
  /** This and what reads one ask GitHub. */
  list_pull_requests: { args: CodebaseOfProject; result: PullRequests }
  list_pull_request_files: {
    args: FilesOfPullRequest
    result: PullRequestFiles
  }
  list_code_folders: { args: CodeFolders; result: CodeFolder[] }
  list_codebases: { args: OneProject; result: Codebase[] }
  list_folders: { args: OnePlace; result: Folder[] }
  list_items: { args: OnePlace; result: ItemSummary[] }
  list_projects: { args: OneWorkspace; result: Project[] }
  list_recent_items: { args: RecentItems; result: RecentItem[] }
  list_reminders: { args: OneWorkspace; result: Reminder[] }
  /** In the terminals of every window. */
  list_running_programs: { args: Record<string, never>; result: RunningProgram[] }
  list_workspaces: { args: Record<string, never>; result: Workspace[] }
  /** What a link in a text names, or nothing when the workspace has no such record. */
  look_up_record: { args: RecordOfWorkspace; result: FoundRecord | null }
  move_folder: { args: FolderMove; result: null }
  move_elsewhere: { args: MoveElsewhere; result: null }
  open_attachment: { args: OneAttachment; result: null }
  /** In one of these apps. */
  open_code_file: { args: CodeFileForApp; result: null }
  /** Gives what adds Strander to an AI app to the app that opens such files. */
  open_extension: { args: Record<string, never>; result: null }
  /** In the person's browser, as the two after it. */
  open_web_page: { args: PageOfWeb; result: null }
  open_gh_page: { args: Record<string, never>; result: null }
  open_on_github: { args: PageOfGitHub; result: null }
  pull_commits: { args: Pull; result: null }
  push_commits: { args: CodebaseOfProject; result: null }
  read_pull_request: { args: PullRequestOfCodebase; result: PullRequestRead }
  /** What one of its commits says and changes. */
  read_pull_request_commit: { args: CommitToRead; result: CommitOnGitHub }
  read_pull_request_file: {
    args: FileStatesOfPullRequest
    result: FileStates
  }
  read_pull_request_image: { args: ImageOfPullRequest; result: ArrayBuffer | number[] }
  read_worktree: { args: WorktreeOfCodebase; result: GitState }
  read_worktree_file: { args: FileOfWorktree; result: FileStates }
  read_blame: { args: FileOfCommit; result: Blame }
  read_commit: { args: CommitOfCodebase; result: CommitRead }
  read_commit_file: { args: FileOfCommit; result: FileStates }
  /** Nothing when the last commit has no such file. */
  read_committed_file: { args: CommittedFile; result: string | null }
  /** Nothing when it has no Git. */
  read_git_state: { args: CodebaseOfProject; result: GitState | null }
  rollback_files: { args: Rollback; result: null }
  /** Runs the code of a page in a view above the window, in the place of the one before. */
  run_page: { args: PageToRun; result: null }
  /** Follows the window, or hides the page while something is above it. */
  place_page: { args: PagePlacing; result: null }
  stop_page: { args: Record<string, never>; result: null }
  print_copy: { args: Record<string, never>; result: null }
  save_attachment: { args: OneAttachment; result: boolean }
  save_copy: { args: CopyToSave; result: boolean }
  save_extension: { args: Record<string, never>; result: boolean }
  sort_folder: { args: FolderSort; result: null }
  move_item: { args: ItemMove; result: null }
  open_terminal: { args: NewTerminal; result: null }
  /** Nothing when the file still is as the page has it. */
  read_code_file: { args: CodeFileRead; result: CodeFile | null }
  read_item: { args: ItemOfPlace; result: Item }
  read_last_saved: { args: OneWorkspace; result: LastSaved }
  /** Bytes, which come as a list of numbers when Tauri has to take its slower way. */
  read_terminal: { args: OpenTerminal; result: ArrayBuffer | number[] }
  resize_terminal: { args: TerminalSize; result: null }
  switch_branch: { args: BranchOfCodebase; result: null }
  unlink_codebase: { args: CodebaseOfProject; result: null }
  unlink_items: { args: ItemLink; result: null }
  list_versions: { args: OneDocument; result: Versions }
  read_version: { args: OneVersion; result: VersionText }
  save_version: { args: VersionToSave; result: Versions }
  go_back_to_version: { args: WayBack; result: Item }
  note_versions_seen: { args: OneVersion; result: null }
  list_document_comments: { args: OneDocument; result: DocumentComment[] }
  comment_on_document: { args: NewDocumentComment; result: null }
  answer_document_comment: { args: NewCommentAnswer; result: null }
  close_document_comment: { args: CommentClosing; result: null }
  delete_document_comment: { args: OneDocumentComment; result: null }
  note_answers_seen: { args: OneDocument; result: null }
  write_code_file: { args: CodeFileChange; result: string }
  write_log: { args: PageLine; result: null }
  write_terminal: { args: TerminalInput; result: null }
  add_comment: { args: NewComment; result: Ticket }
  add_criterion: { args: NewCriterion; result: Ticket }
  arrange_ticket: { args: TicketArrangement; result: Ticket }
  change_comment: { args: CommentChange; result: Ticket }
  change_criterion: { args: CriterionChange; result: Ticket }
  change_sprint: { args: SprintChange; result: Sprint }
  change_ticket: { args: TicketChange; result: Ticket }
  change_tracker: { args: TrackerChange; result: Tracker }
  create_sprint: { args: NewSprint; result: Sprint }
  create_ticket: { args: NewTicket; result: Ticket }
  create_tracker: { args: NewTracker; result: Tracker }
  delete_comment: { args: CommentDeletion; result: Ticket }
  delete_criterion: { args: CriterionDeletion; result: Ticket }
  delete_sprint: { args: SprintDeletion; result: null }
  delete_ticket: { args: TicketDeletion; result: null }
  delete_tracker: { args: TrackerDeletion; result: null }
  finish_sprint: { args: SprintEnd; result: Sprint }
  link_ticket: { args: TicketLink; result: Ticket }
  list_linked_tickets: { args: TicketsOfItem; result: LinkedTicket[] }
  list_trackers: { args: OneProject; result: TrackerSummary[] }
  read_board: { args: OneTracker; result: Board }
  read_ticket: { args: OneTicket; result: Ticket }
  rename_column: { args: ColumnName; result: Tracker }
  start_sprint: { args: SprintChange; result: Sprint }
  answer_agent: { args: Answer; result: null }
  decide_agent: { args: AgentDecision; result: AgentsState }
  dismiss_agent: { args: AgentRef; result: null }
  open_new_to_ai: { args: NewProjectsForAi; result: AiAccess }
  open_to_ai: { args: PlacesForAi; result: AiAccess }
  read_ai_access: { args: Record<string, never>; result: AiAccess }
  forget_agent: { args: AgentApp; result: AgentsState }
  /** The last first. */
  list_activity: { args: OnePlace; result: Activity[] }
  list_activity_during: { args: ActivityDuring; result: Activity[] }
  read_pulse: { args: PulseOf; result: Pulse }
  note_open: { args: OpenNow; result: null }
  /** Nothing when it changed no text. */
  read_change: { args: ChangeRef; result: ChangedText | null }
  turn_agent_access: { args: AgentAccess; result: AgentsState }
  undo_change: { args: ChangeRef; result: null }
  /** Waits until something is not as in the version that the page has, for half a minute at most. */
  watch_agents: { args: AgentsSince; result: AgentsState }
  /** Ends this window, or closes it as its button does when it is the last one. */
  end_window: { args: Record<string, never>; result: null }
  /** Says whom this window is for, so that others can lead to it. */
  note_window: { args: WindowOf; result: null }
  /** Brings a window to the front, and tells whether there is one. */
  find_window: { args: WindowSought; result: boolean }
  open_window: { args: WindowStart; result: null }
  /** Has the other windows read their records again. */
  tell_windows: { args: Record<string, never>; result: null }
  /** Asks GitHub for a newer version, or says how far one is that is being installed. */
  check_update: { args: Record<string, never>; result: UpdateState }
  /** The same as it is known by now. GitHub is asked nothing. */
  read_update: { args: Record<string, never>; result: UpdateState }
  /** Answers once it is installed. */
  install_update: { args: VersionToInstall; result: UpdateState }
  /** Ends every window and starts the version that was installed. */
  restart_app: { args: Record<string, never>; result: null }
  read_notifications: {
    args: Record<string, never>
    result: NotificationsState
  }
  /** Asks the system for its permission too, when that was not asked yet. */
  choose_notifications: { args: NoticeChoices; result: NotificationsState }
  /** Waits as `watch_agents` does. */
  watch_window: { args: NewsSince; result: WindowNews }
}

export type CommandName = keyof Commands

/**
 * Whether the other windows have records to read again after a command. Code and Git they look at by themselves. A test compares
 * the names with the core's own list.
 */
export const changesRecords: Record<CommandName, boolean> = {
  add_review_comment: true,
  change_review_comment: true,
  delete_review_comment: true,
  list_pins: false,
  read_review: false,
  link_pull_request: true,
  list_pull_requests_by_number: false,
  list_tickets_of_pull_request: false,
  set_pin: true,
  unlink_pull_request: true,
  start_pull_request: false,
  create_pull_request: false,
  mark_file_viewed: false,
  list_tours_of_pull_request: false,
  list_viewed_files: false,
  send_answer: false,
  send_review: true,
  write_review_summary: true,
  allow_pull_requests: true,
  allow_worktrees: true,
  find_pull_requests: false,
  find_records: false,
  list_pull_requests: false,
  list_pull_request_files: false,
  open_code_file: false,
  open_gh_page: false,
  open_web_page: false,
  open_on_github: false,
  read_pull_request: false,
  read_pull_request_commit: false,
  read_pull_request_file: false,
  read_pull_request_image: false,
  attach_files: true,
  change_pinned_note: true,
  change_folder: true,
  change_item: true,
  change_project: true,
  ask_question: true,
  change_question: true,
  decide_question: true,
  delete_question: true,
  list_questions: false,
  reopen_question: true,
  change_reminder: true,
  change_workspace: true,
  close_terminal: false,
  commit_files: false,
  create_pinned_note: true,
  create_branch: false,
  create_folder: true,
  create_item: true,
  create_project: true,
  create_reminder: true,
  create_workspace: true,
  delete_pinned_note: true,
  delete_attachment: true,
  delete_folder: true,
  delete_item: true,
  delete_project: true,
  delete_reminder: true,
  fetch_commits: false,
  check_code_files: false,
  create_code_entry: false,
  rename_code_entry: false,
  delete_code_entry: false,
  find_code_files: false,
  find_code_lines: false,
  go_to_terminal: false,
  import_page: true,
  link_codebase: true,
  link_folder: true,
  link_chosen_folder: true,
  link_chosen_codebase: true,
  list_linked_folders: false,
  unlink_folder: true,
  move_linked_entry: false,
  copy_linked_entry: false,
  look_at_linked_file: false,
  list_apps_of_linked_file: false,
  open_linked_file: false,
  read_linked_image: false,
  link_items: true,
  list_pinned_notes: false,
  list_apps: false,
  list_branches: false,
  list_commits: false,
  list_worktrees: false,
  list_code_folders: false,
  list_codebases: false,
  list_folders: false,
  list_items: false,
  list_projects: false,
  list_recent_items: false,
  list_reminders: false,
  list_running_programs: false,
  list_workspaces: false,
  look_up_record: false,
  move_folder: true,
  move_elsewhere: true,
  move_item: true,
  open_attachment: false,
  open_extension: false,
  open_terminal: false,
  pull_commits: false,
  push_commits: false,
  read_code_file: false,
  read_blame: false,
  read_commit: false,
  read_worktree: false,
  read_worktree_file: false,
  read_commit_file: false,
  read_committed_file: false,
  read_git_state: false,
  read_item: false,
  read_last_saved: false,
  rollback_files: false,
  run_page: false,
  place_page: false,
  stop_page: false,
  print_copy: false,
  save_attachment: false,
  save_copy: false,
  save_extension: false,
  sort_folder: true,
  read_terminal: false,
  resize_terminal: false,
  switch_branch: false,
  unlink_codebase: true,
  unlink_items: true,
  list_versions: false,
  read_version: false,
  save_version: true,
  go_back_to_version: true,
  note_versions_seen: true,
  list_document_comments: false,
  comment_on_document: true,
  answer_document_comment: true,
  close_document_comment: true,
  delete_document_comment: true,
  note_answers_seen: true,
  write_code_file: false,
  write_log: false,
  write_terminal: false,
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
  list_linked_tickets: false,
  list_trackers: false,
  read_board: false,
  read_ticket: false,
  rename_column: true,
  start_sprint: true,
  answer_agent: true,
  decide_agent: true,
  dismiss_agent: true,
  open_new_to_ai: true,
  open_to_ai: true,
  read_ai_access: false,
  forget_agent: true,
  list_activity: false,
  list_activity_during: false,
  read_pulse: false,
  note_open: false,
  read_change: false,
  turn_agent_access: true,
  undo_change: true,
  watch_agents: false,
  end_window: false,
  note_window: false,
  find_window: false,
  open_window: false,
  tell_windows: false,
  check_update: false,
  read_update: false,
  install_update: false,
  restart_app: false,
  read_notifications: false,
  choose_notifications: true,
  watch_window: false
}

let hasOthers = false

/** Says whether there are other windows, which are told of each change then. */
export const noteOtherWindows = (areThere: boolean) => {
  hasOthers = areThere
}

/**
 * Calls a command of the core. A failed call rejects with a `CommandError`. Tauri refuses a command the window was
 * not granted with a text instead, which becomes an internal error, because the page never calls such a command.
 */
export const call = async <Name extends CommandName>(
  name: Name,
  args: Commands[Name]['args']
): Promise<Commands[Name]['result']> => {
  try {
    const result = await invoke<Commands[Name]['result']>(name, { args })
    if (hasOthers && changesRecords[name]) {
      invoke('tell_windows', { args: {} }).catch(() => logError('The other windows could not be told of a change'))
    }
    return result
  } catch (error) {
    throw isCommandError(error) ? error : internal(String(error))
  }
}

/** Whether the window fills the screen. An answer that does not come counts as no. */
export const isFullScreen = () =>
  invoke<unknown>('plugin:window|is_fullscreen').then(
    (isFull) => isFull === true,
    () => false
  )

/** Lets the window fill the screen, as the Mac's green button does. */
export const enterFullScreen = () => {
  invoke('plugin:window|set_fullscreen', { value: true }).catch(() => logError('The window could not fill the screen'))
}

/** Gives the window its size and the Mac's own frame back. */
export const leaveFullScreen = () => {
  invoke('plugin:window|set_fullscreen', { value: false }).catch(() =>
    logError('The window could not leave full screen')
  )
}

/** Closes the window as its own button does. On a Mac the app goes on without it. */
export const closeWindow = () => {
  invoke('plugin:window|close').catch(() => logError('The window could not be closed'))
}

/** Writes an error of the page to the log, never with what a person wrote. A line that cannot be written is lost. */
export const logError = (message: string) => {
  call('write_log', { level: 'error', message: message.slice(0, 2000) }).catch(() => {})
}

const isCommandError = (error: unknown): error is CommandError =>
  typeof error === 'object' && error !== null && 'kind' in error && 'code' in error

const internal = (message: string): CommandError => ({ kind: 'internal', code: 'app.internal', message })
