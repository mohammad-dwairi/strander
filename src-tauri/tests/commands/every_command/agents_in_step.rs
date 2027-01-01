//! What a person does by hand, beside what an AI app can do with an action. A new command fails here until somebody says which
//! action does the same, or why no app is to do it.
use std::collections::{BTreeMap, BTreeSet};

use strander_agents::actions;

use crate::every_command::COMMANDS;

/// What an app has for a command.
enum Has {
    /// The actions that do the same, or say the same.
    Actions(&'static [&'static str]),
    Nothing(Why),
}

/// Why an app has nothing for a command. Each of these is the choice of the person who uses Strander.
enum Why {
    /// An app deletes nothing. What it created itself it can take back, with `undo_change`.
    Deletes,
    /// The person alone says what stands on their home pages: pins and pinned notes.
    HomePage,
    /// Workspaces are the person's own to create and to change.
    Workspace,
    /// An app writes code and uses Git with its own tools, in the folder that `get_context` names.
    HasItsOwnTools,
    /// The person alone says which folders and files of the Mac Strander reaches, in a dialog of the system.
    ReachesTheMac,
    /// The person alone lets an app in, answers it and sends it away.
    DecidesOnApps,
    /// The person alone decides what is open in a project, and opens it again.
    DecidesQuestions,
    /// The person alone moves something into another project or workspace: it changes who can see it, and which apps can.
    ChangesWhoSees,
    /// The person alone creates a pull request, sends a review, says what it comes to and marks what they
    /// viewed: what goes to GitHub is said in their name.
    SpeaksForThePerson,
    /// The person alone says when the code of a page runs, and when it stops.
    RunsCode,
    /// An app gets the text, which says where each image is, and has its own way to GitHub.
    IsInTheText,
    /// The page tells the core what is on screen, or what went wrong in it, and the windows are the person's own.
    IsOfThePage,
    /// What an app changes in a document is a version by itself. The person alone saves others and goes back to one.
    KeepsVersions,
    /// The person alone says which version of Strander runs.
    ReplacesStrander,
}

use Has::{Actions, Nothing};
use Why::{
    ChangesWhoSees, DecidesOnApps, DecidesQuestions, Deletes, HasItsOwnTools, HomePage,
    IsInTheText, IsOfThePage, KeepsVersions, ReachesTheMac, ReplacesStrander, RunsCode,
    SpeaksForThePerson, Workspace,
};

const HAS: &[(&str, Has)] = &[
    ("add_comment", Actions(&["comment_on_ticket"])),
    ("add_criterion", Actions(&["add_criterion"])),
    ("add_review_comment", Actions(&["comment_on_pull_request"])),
    ("allow_pull_requests", Nothing(ReachesTheMac)),
    ("allow_worktrees", Nothing(ReachesTheMac)),
    ("answer_agent", Nothing(DecidesOnApps)),
    ("arrange_ticket", Actions(&["change_ticket"])),
    ("attach_files", Nothing(ReachesTheMac)),
    ("ask_question", Actions(&["add_question"])),
    ("change_question", Actions(&["change_question"])),
    ("decide_question", Nothing(DecidesQuestions)),
    ("delete_question", Nothing(Deletes)),
    (
        "list_questions",
        Actions(&["list_questions", "read_question"]),
    ),
    ("reopen_question", Nothing(DecidesQuestions)),
    ("change_pinned_note", Nothing(HomePage)),
    ("change_comment", Actions(&["change_comment"])),
    ("change_criterion", Actions(&["change_criterion"])),
    ("change_folder", Actions(&["rename_folder"])),
    (
        "change_item",
        Actions(&[
            "change_document",
            "change_canvas",
            "change_page",
            "change_tour",
        ]),
    ),
    ("change_project", Actions(&["change_project"])),
    ("change_reminder", Actions(&["change_reminder"])),
    ("change_review_comment", Actions(&["change_review_comment"])),
    ("change_sprint", Actions(&["change_sprint"])),
    ("change_ticket", Actions(&["change_ticket"])),
    ("change_tracker", Actions(&["change_tracker"])),
    ("change_workspace", Nothing(Workspace)),
    ("check_code_files", Nothing(HasItsOwnTools)),
    ("check_update", Nothing(ReplacesStrander)),
    ("read_update", Nothing(ReplacesStrander)),
    ("choose_notifications", Nothing(IsOfThePage)),
    ("close_terminal", Nothing(HasItsOwnTools)),
    ("commit_files", Nothing(HasItsOwnTools)),
    ("create_pinned_note", Nothing(HomePage)),
    ("create_branch", Nothing(HasItsOwnTools)),
    ("create_code_entry", Nothing(HasItsOwnTools)),
    ("delete_code_entry", Nothing(Deletes)),
    ("open_web_page", Nothing(ReachesTheMac)),
    ("rename_code_entry", Nothing(HasItsOwnTools)),
    ("create_folder", Actions(&["create_folder"])),
    (
        "create_item",
        Actions(&[
            "create_document",
            "create_canvas",
            "create_page",
            "create_tour",
            "create_scratch",
        ]),
    ),
    ("create_project", Actions(&["create_project"])),
    ("create_pull_request", Nothing(SpeaksForThePerson)),
    ("create_reminder", Actions(&["create_reminder"])),
    ("create_sprint", Actions(&["plan_sprint"])),
    ("create_ticket", Actions(&["create_ticket"])),
    ("create_tracker", Actions(&["create_tracker"])),
    ("create_workspace", Nothing(Workspace)),
    ("decide_agent", Nothing(DecidesOnApps)),
    ("delete_pinned_note", Nothing(Deletes)),
    ("delete_attachment", Nothing(Deletes)),
    ("delete_comment", Nothing(Deletes)),
    ("delete_criterion", Nothing(Deletes)),
    ("delete_folder", Nothing(Deletes)),
    ("delete_item", Nothing(Deletes)),
    ("delete_project", Nothing(Deletes)),
    ("delete_reminder", Nothing(Deletes)),
    ("delete_review_comment", Nothing(Deletes)),
    ("delete_sprint", Nothing(Deletes)),
    ("delete_ticket", Nothing(Deletes)),
    ("delete_tracker", Nothing(Deletes)),
    ("dismiss_agent", Nothing(DecidesOnApps)),
    ("end_window", Nothing(IsOfThePage)),
    ("fetch_commits", Nothing(HasItsOwnTools)),
    ("find_code_files", Nothing(HasItsOwnTools)),
    ("find_code_lines", Nothing(HasItsOwnTools)),
    ("find_pull_requests", Nothing(HasItsOwnTools)),
    ("find_records", Actions(&["search"])),
    ("finish_sprint", Actions(&["finish_sprint"])),
    ("forget_agent", Nothing(DecidesOnApps)),
    ("go_to_terminal", Nothing(IsOfThePage)),
    ("import_page", Nothing(ReachesTheMac)),
    ("install_update", Nothing(ReplacesStrander)),
    ("link_codebase", Nothing(ReachesTheMac)),
    ("copy_linked_entry", Nothing(ReachesTheMac)),
    ("link_chosen_codebase", Nothing(ReachesTheMac)),
    ("link_chosen_folder", Nothing(ReachesTheMac)),
    ("link_folder", Nothing(ReachesTheMac)),
    ("list_linked_folders", Nothing(ReachesTheMac)),
    ("list_apps_of_linked_file", Nothing(ReachesTheMac)),
    ("look_at_linked_file", Nothing(ReachesTheMac)),
    ("move_linked_entry", Nothing(ReachesTheMac)),
    ("open_linked_file", Nothing(ReachesTheMac)),
    ("read_linked_image", Nothing(ReachesTheMac)),
    ("unlink_folder", Nothing(ReachesTheMac)),
    ("link_items", Actions(&["link"])),
    ("link_pull_request", Actions(&["link_pull_request"])),
    ("link_ticket", Actions(&["link"])),
    ("list_activity", Actions(&["list_changes"])),
    ("list_activity_during", Actions(&["list_changes"])),
    ("list_pinned_notes", Actions(&["list_contents"])),
    ("list_apps", Nothing(ReachesTheMac)),
    ("list_branches", Nothing(HasItsOwnTools)),
    ("list_code_folders", Nothing(HasItsOwnTools)),
    ("list_codebases", Actions(&["list_contents"])),
    ("list_commits", Nothing(HasItsOwnTools)),
    ("list_folders", Actions(&["list_contents"])),
    ("list_items", Actions(&["list_contents"])),
    ("list_linked_tickets", Actions(&["read_ticket"])),
    ("list_pins", Actions(&["list_contents"])),
    ("list_projects", Actions(&["list_projects"])),
    ("list_pull_request_files", Actions(&["read_pull_request"])),
    ("list_pull_requests", Nothing(HasItsOwnTools)),
    ("list_pull_requests_by_number", Nothing(HasItsOwnTools)),
    ("list_recent_items", Actions(&["list_changes"])),
    ("list_reminders", Actions(&["list_contents"])),
    ("list_running_programs", Nothing(HasItsOwnTools)),
    ("list_tickets_of_pull_request", Actions(&["read_ticket"])),
    ("list_tours_of_pull_request", Actions(&["read_items"])),
    ("list_trackers", Actions(&["list_contents"])),
    ("list_viewed_files", Nothing(SpeaksForThePerson)),
    ("list_workspaces", Actions(&["list_projects"])),
    ("list_worktrees", Nothing(HasItsOwnTools)),
    (
        "look_up_record",
        Actions(&["read_items", "read_tracker", "read_ticket"]),
    ),
    ("mark_file_viewed", Nothing(SpeaksForThePerson)),
    ("move_elsewhere", Nothing(ChangesWhoSees)),
    ("move_folder", Actions(&["move"])),
    ("move_item", Actions(&["move"])),
    ("note_open", Nothing(IsOfThePage)),
    ("note_window", Nothing(IsOfThePage)),
    ("find_window", Nothing(IsOfThePage)),
    ("open_attachment", Nothing(ReachesTheMac)),
    ("open_code_file", Nothing(ReachesTheMac)),
    ("open_extension", Nothing(DecidesOnApps)),
    ("open_new_to_ai", Nothing(DecidesOnApps)),
    ("open_to_ai", Nothing(DecidesOnApps)),
    ("read_ai_access", Nothing(DecidesOnApps)),
    ("open_gh_page", Nothing(ReachesTheMac)),
    ("open_on_github", Nothing(ReachesTheMac)),
    ("open_terminal", Nothing(HasItsOwnTools)),
    ("open_window", Nothing(IsOfThePage)),
    ("place_page", Nothing(IsOfThePage)),
    ("print_copy", Nothing(ReachesTheMac)),
    ("pull_commits", Nothing(HasItsOwnTools)),
    ("push_commits", Nothing(HasItsOwnTools)),
    ("read_blame", Nothing(HasItsOwnTools)),
    ("read_pulse", Actions(&["list_changes", "read_tracker"])),
    ("read_board", Actions(&["read_tracker"])),
    ("read_change", Actions(&["read_change"])),
    ("read_code_file", Nothing(HasItsOwnTools)),
    ("read_commit", Nothing(HasItsOwnTools)),
    ("read_commit_file", Nothing(HasItsOwnTools)),
    ("read_committed_file", Nothing(HasItsOwnTools)),
    ("read_git_state", Nothing(HasItsOwnTools)),
    ("read_item", Actions(&["read_items"])),
    ("read_last_saved", Actions(&["read_items"])),
    ("read_notifications", Nothing(IsOfThePage)),
    ("read_pull_request", Actions(&["read_pull_request"])),
    ("read_pull_request_commit", Nothing(HasItsOwnTools)),
    (
        "read_pull_request_file",
        Actions(&["read_pull_request_file"]),
    ),
    ("read_pull_request_image", Nothing(IsInTheText)),
    ("read_review", Actions(&["read_pull_request"])),
    ("read_terminal", Nothing(HasItsOwnTools)),
    ("read_ticket", Actions(&["read_ticket"])),
    ("read_worktree", Nothing(HasItsOwnTools)),
    ("read_worktree_file", Nothing(HasItsOwnTools)),
    ("rename_column", Actions(&["change_tracker"])),
    ("resize_terminal", Nothing(HasItsOwnTools)),
    ("restart_app", Nothing(ReplacesStrander)),
    ("rollback_files", Nothing(HasItsOwnTools)),
    ("run_page", Nothing(RunsCode)),
    ("save_attachment", Nothing(ReachesTheMac)),
    ("save_copy", Nothing(ReachesTheMac)),
    ("save_extension", Nothing(DecidesOnApps)),
    ("send_answer", Nothing(SpeaksForThePerson)),
    ("send_review", Nothing(SpeaksForThePerson)),
    ("set_pin", Nothing(HomePage)),
    ("sort_folder", Actions(&["move"])),
    ("start_pull_request", Nothing(SpeaksForThePerson)),
    ("start_sprint", Actions(&["change_sprint"])),
    ("stop_page", Nothing(RunsCode)),
    ("switch_branch", Nothing(HasItsOwnTools)),
    ("tell_windows", Nothing(IsOfThePage)),
    ("turn_agent_access", Nothing(DecidesOnApps)),
    ("undo_change", Actions(&["undo_change"])),
    ("unlink_pull_request", Actions(&["link_pull_request"])),
    ("unlink_codebase", Nothing(ReachesTheMac)),
    ("unlink_items", Actions(&["link"])),
    ("list_versions", Actions(&["read_items"])),
    ("read_version", Actions(&["read_change"])),
    ("save_version", Nothing(KeepsVersions)),
    ("go_back_to_version", Nothing(KeepsVersions)),
    ("note_versions_seen", Nothing(IsOfThePage)),
    ("list_document_comments", Actions(&["read_comments"])),
    ("comment_on_document", Nothing(SpeaksForThePerson)),
    ("answer_document_comment", Actions(&["answer_comment"])),
    ("close_document_comment", Nothing(SpeaksForThePerson)),
    ("delete_document_comment", Nothing(Deletes)),
    ("note_answers_seen", Nothing(IsOfThePage)),
    ("watch_agents", Nothing(IsOfThePage)),
    ("watch_window", Nothing(IsOfThePage)),
    ("write_code_file", Nothing(HasItsOwnTools)),
    ("write_log", Nothing(IsOfThePage)),
    ("write_review_summary", Nothing(SpeaksForThePerson)),
    ("write_terminal", Nothing(HasItsOwnTools)),
];

/// The actions that are about the app itself and its agents, or about many things at once.
const OF_THE_APP: &[&str] = &[
    "ask_person",
    "claim_ticket",
    "get_context",
    "release_ticket",
    "report_status",
    "search",
];

#[test]
fn should_say_of_every_command_what_an_app_has_for_it() {
    let commands: BTreeSet<_> = COMMANDS.iter().map(|command| command.name).collect();
    let said: BTreeMap<_, _> = HAS.iter().map(|(name, has)| (*name, has)).collect();

    let missing: Vec<_> = (commands.iter())
        .filter(|name| !said.contains_key(*name))
        .collect();
    assert!(
        missing.is_empty(),
        "a person can do these, so say here which action of `strander-agents` does the same, or why an app cannot: {missing:?}"
    );
    let gone: Vec<_> = (said.keys())
        .filter(|name| !commands.contains(*name))
        .collect();
    assert!(gone.is_empty(), "there are no such commands: {gone:?}");
}

#[test]
fn should_have_every_action_that_is_named_here_and_no_other() {
    let actions: BTreeSet<_> = (actions::all().iter()).map(|action| action.name).collect();
    let named: BTreeSet<_> = (HAS.iter())
        .flat_map(|(_, has)| match has {
            Actions(names) => *names,
            Nothing(_) => &[],
        })
        .chain(OF_THE_APP)
        .copied()
        .collect();

    assert_eq!(actions, named);
}

#[test]
fn should_leave_every_deletion_to_the_person() {
    for (name, has) in HAS {
        let is_deletion = matches!(has, Nothing(Deletes));
        assert_eq!(name.starts_with("delete_"), is_deletion, "{name}");
    }
}
