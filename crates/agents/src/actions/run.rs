use strander_core::records::Records;

use super::around::Around;
use super::done::Done;
use super::given::Nothing;
use super::items::{answering, canvases, documents, linking, pages, reading, tours};
use super::list::Action;
use super::pull_requests::commenting;
use super::refusal::Refusal;
use super::tickets::{comments, criteria};
use super::trackers::sprints;
use super::{
    changes, contents, context, folders, projects, pull_requests, questions, reminders, search,
    tickets, trackers,
};

/// Does what an app asked for. What needs the connection of the app, such as a question to the person or taking a ticket, is done there.
pub(crate) async fn run(
    records: &Records,
    around: &Around<'_>,
    action: Action,
) -> Result<Done, Refusal> {
    let Around {
        open,
        app,
        claims,
        github,
        ..
    } = *around;
    match action {
        Action::GetContext(Nothing {}) => context::context(records, around).await,
        Action::ListProjects(Nothing {}) => projects::list(records).await,
        Action::ListContents(takes) => contents::list(records, takes).await,
        Action::Search(takes) => search::search(records, takes).await,
        Action::ReadItems(takes) => reading::items(records, takes).await,
        Action::ReadTracker(takes) => tickets::read_tracker(records, claims, takes).await,
        Action::ReadTicket(takes) => tickets::read(records, open, claims, takes).await,
        Action::ListChanges(takes) => changes::list(records, takes).await,
        Action::ReadChange(takes) => changes::read(records, takes).await,
        Action::CreateProject(takes) => projects::create(records, takes).await,
        Action::ChangeProject(takes) => projects::change(records, takes).await,
        Action::CreateFolder(takes) => folders::create(records, takes).await,
        Action::RenameFolder(takes) => folders::rename(records, takes).await,
        Action::Move(takes) => folders::move_record(records, takes).await,
        Action::CreateReminder(takes) => reminders::create(records, takes).await,
        Action::ChangeReminder(takes) => reminders::change(records, takes).await,
        Action::ListQuestions(takes) => questions::list(records, takes).await,
        Action::ReadQuestion(takes) => questions::read(records, takes).await,
        Action::AddQuestion(takes) => questions::add(records, open, takes).await,
        Action::ChangeQuestion(takes) => questions::change(records, open, takes).await,
        Action::UndoChange(takes) => changes::undo(records, app, takes).await,
        Action::ChangeComment(takes) => comments::change(records, open, app, takes).await,
        Action::ChangeCriterion(takes) => criteria::change(records, open, takes).await,
        Action::FinishSprint(takes) => sprints::finish(records, takes).await,
        Action::CreateDocument(takes) => documents::create(records, takes).await,
        Action::ReadComments(takes) => answering::read(records, takes).await,
        Action::AnswerComment(takes) => answering::answer(records, takes).await,
        Action::CreatePage(takes) => pages::create(records, takes).await,
        Action::ChangePage(takes) => pages::change(records, takes).await,
        Action::CreateScratch(takes) => documents::create_scratch(records, takes).await,
        Action::ChangeDocument(takes) => documents::change(records, takes).await,
        Action::CreateCanvas(takes) => canvases::create(records, takes).await,
        Action::ChangeCanvas(takes) => canvases::change(records, takes).await,
        Action::CreateTour(takes) => tours::create(records, takes).await,
        Action::ChangeTour(takes) => tours::change(records, takes).await,
        Action::CreateTracker(takes) => trackers::create(records, takes).await,
        Action::ChangeTracker(takes) => trackers::change(records, takes).await,
        Action::PlanSprint(takes) => sprints::plan(records, takes).await,
        Action::ChangeSprint(takes) => sprints::change(records, takes).await,
        Action::CreateTicket(takes) => tickets::create(records, takes).await,
        Action::ChangeTicket(takes) => tickets::change(records, open, takes).await,
        Action::CommentOnTicket(takes) => comments::add(records, open, takes).await,
        Action::AddCriterion(takes) => criteria::add(records, open, takes).await,
        Action::ReadPullRequest(Nothing {}) => pull_requests::read(records, github, open).await,
        Action::ReadPullRequestFile(takes) => {
            pull_requests::read_file(records, github, open, takes).await
        }
        Action::CommentOnPullRequest(takes) => {
            commenting::comment(records, github, open, takes).await
        }
        Action::ChangeReviewComment(takes) => commenting::change(records, open, app, takes).await,
        Action::LinkPullRequest(takes) => {
            pull_requests::linking::change(records, open, takes).await
        }
        Action::LinkRecords(takes) => linking::link(records, open, takes).await,
        Action::ReportStatus(_)
        | Action::AskPerson(_)
        | Action::ClaimTicket(_)
        | Action::ReleaseTicket(_) => Err(Refusal::new("This needs a connection.")),
    }
}
