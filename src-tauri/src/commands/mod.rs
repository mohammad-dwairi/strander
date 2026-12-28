//! The commands the page may call, one file per area.
//!
//! A command is added in five places at once: its function here, [`handler`], the list in `build.rs`, the
//! capability of the window, and the page's list in `src/ipc/commands.ts`.

pub mod activity;
pub mod agents;
pub mod announcements;
pub mod arguments;
pub mod attachments;
pub mod codebases;
pub mod copies;
pub mod error;
pub mod folders;
pub mod git;
pub mod github;
pub mod items;
pub mod logging;
pub mod notifications;
pub mod pages;
pub mod pins;
pub mod projects;
pub mod reminders;
pub mod search;
pub mod terminals;
pub mod tickets;
pub mod trackers;
pub mod windows;
pub mod workspaces;

use tauri::Runtime;
use tauri::ipc::Invoke;

/// Every command of the app, for `tauri::Builder::invoke_handler`.
pub fn handler<R: Runtime>() -> impl Fn(Invoke<R>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        activity::list_activity,
        activity::read_change,
        activity::undo_change,
        agents::answer_agent,
        agents::decide_agent,
        agents::dismiss_agent,
        agents::allow_personal,
        agents::forget_agent,
        agents::note_open,
        agents::turn_agent_access,
        agents::watch_agents,
        announcements::change_announcement,
        announcements::create_announcement,
        announcements::delete_announcement,
        announcements::list_announcements,
        attachments::attach_files,
        attachments::delete_attachment,
        attachments::open_attachment,
        attachments::save_attachment,
        codebases::allow_worktrees,
        codebases::check_code_files,
        codebases::create_code_entry,
        codebases::delete_code_entry,
        codebases::rename_code_entry,
        codebases::find_code_files,
        codebases::find_code_lines,
        codebases::link_codebase,
        codebases::list_apps,
        codebases::list_code_folders,
        codebases::list_codebases,
        codebases::open_code_file,
        codebases::read_code_file,
        codebases::unlink_codebase,
        codebases::write_code_file,
        copies::print_copy,
        copies::save_copy,
        pages::run_page,
        pages::place_page,
        pages::stop_page,
        folders::change_folder,
        folders::create_folder,
        folders::delete_folder,
        folders::list_folders,
        folders::move_folder,
        folders::move_elsewhere,
        folders::sort_folder,
        git::commit_files,
        git::create_branch,
        git::fetch_commits,
        git::list_branches,
        git::list_commits,
        git::list_worktrees,
        git::pull_commits,
        git::push_commits,
        git::read_blame,
        git::read_commit,
        git::read_commit_file,
        git::read_committed_file,
        git::read_git_state,
        git::read_worktree,
        git::read_worktree_file,
        git::rollback_files,
        git::switch_branch,
        github::add_review_comment,
        github::allow_pull_requests,
        github::change_review_comment,
        github::create_pull_request,
        github::delete_review_comment,
        github::find_pull_requests,
        github::list_pull_request_files,
        github::list_pull_requests,
        github::open_gh_page,
        github::open_on_github,
        github::read_pull_request,
        github::read_pull_request_file,
        github::read_review,
        github::link_pull_request,
        github::list_pull_requests_by_number,
        github::list_tickets_of_pull_request,
        github::unlink_pull_request,
        github::send_review,
        github::start_pull_request,
        github::write_review_summary,
        items::change_item,
        items::create_item,
        items::delete_item,
        items::import_page,
        items::link_items,
        items::list_items,
        items::list_recent_items,
        items::move_item,
        items::read_item,
        items::unlink_items,
        logging::write_log,
        notifications::choose_notifications,
        notifications::read_notifications,
        pins::list_pins,
        pins::set_pin,
        projects::change_project,
        projects::create_project,
        projects::delete_project,
        projects::list_projects,
        reminders::change_reminder,
        reminders::create_reminder,
        reminders::delete_reminder,
        reminders::list_reminders,
        search::find_records,
        search::look_up_record,
        terminals::close_terminal,
        terminals::is_terminal_busy,
        terminals::open_terminal,
        terminals::read_terminal,
        terminals::resize_terminal,
        terminals::write_terminal,
        tickets::add_comment,
        tickets::add_criterion,
        tickets::arrange_ticket,
        tickets::change_comment,
        tickets::change_criterion,
        tickets::change_ticket,
        tickets::create_ticket,
        tickets::delete_comment,
        tickets::delete_criterion,
        tickets::delete_ticket,
        tickets::link_ticket,
        tickets::list_linked_tickets,
        tickets::read_ticket,
        trackers::change_sprint,
        trackers::change_tracker,
        trackers::create_sprint,
        trackers::create_tracker,
        trackers::delete_sprint,
        trackers::delete_tracker,
        trackers::finish_sprint,
        trackers::list_trackers,
        trackers::read_board,
        trackers::rename_column,
        trackers::start_sprint,
        windows::end_window,
        windows::open_window,
        windows::tell_windows,
        windows::watch_window,
        workspaces::change_workspace,
        workspaces::create_workspace,
        workspaces::list_workspaces,
        workspaces::read_last_saved
    ]
}
