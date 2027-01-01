//! What an AI app talks to, by the Model Context Protocol.

mod words;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use rmcp::handler::server::ServerHandler;
use rmcp::model::{
    CacheScope, CallToolRequestParams, CallToolResponse, CallToolResult, ContentBlock,
    DiscoverResult, ErrorData, GetSkillRequestParams, GetSkillResult, Implementation,
    InitializeRequestParams, InitializeResult, ListSkillsResult, ListToolsResult,
    PaginatedRequestParams, ReadResourceRequestParams, ReadResourceResponse, ReadResourceResult,
    ResourceContents, ServerCapabilities, ServerConfig, Tool, ToolAnnotations,
};
use rmcp::service::{RequestContext, RoleServer};
use strander_agents::actions;
use strander_agents::wire::Beginning;
use tokio::time::timeout;

use crate::skills;
use crate::strander::{App, Strander};
use crate::three::{self, Asks};
use words::{BEGIN_BY_LOOKING, OVERVIEW, RULES, WHAT_IT_IS};

/// For how long an app waits for the open Strander at its start. Claude Code gives a helper 3 seconds.
const LONGEST_START: Duration = Duration::from_millis(1500);

/// For how long an app may keep what this offers: it changes with the program alone.
const FRESH_MS: u64 = 3_600_000;

/// How the actions are offered.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Offer {
    /// A tool for each action.
    Each,
    /// The trial of three tools for all of them.
    Three,
}

/// What an AI app talks to.
#[derive(Clone)]
pub struct Server {
    strander: Arc<Strander>,
    /// Where the app works, when that is known.
    works_in: Option<PathBuf>,
    offer: Offer,
}

impl Server {
    /// A server for the Strander that keeps its records in `data_folder`, and for an app that works in `works_in`.
    pub fn new(data_folder: &Path, works_in: Option<PathBuf>) -> Self {
        let strander = Arc::new(Strander::new(data_folder));
        Self {
            strander,
            works_in,
            offer: Offer::Each,
        }
    }

    #[must_use]
    pub fn offering(self, offer: Offer) -> Self {
        Self { offer, ..self }
    }

    fn rules(&self) -> String {
        match self.offer {
            Offer::Each => RULES.to_owned(),
            Offer::Three => format!("{}{RULES}", three::HOW),
        }
    }

    /// What the AI of `app` is told at its start. Strander says which project it works for when it is open and the person
    /// allowed the app, and otherwise the AI has to look.
    async fn instructions(&self, app: App) -> String {
        let begins = match &self.works_in {
            Some(folder) => timeout(LONGEST_START, self.strander.begin(app, folder)).await,
            None => Ok(None),
        };
        match begins.ok().flatten() {
            Some(Beginning { place, overview }) => {
                let overview = overview.map(|overview| format!("\n\n{OVERVIEW}{overview}"));
                let overview = overview.unwrap_or_default();
                format!("{WHAT_IT_IS}- {place}\n{}{overview}", self.rules())
            }
            None => format!("{WHAT_IT_IS}- {BEGIN_BY_LOOKING}\n{}", self.rules()),
        }
    }
}

impl ServerHandler for Server {
    fn get_info(&self) -> ServerConfig {
        let capabilities = ServerCapabilities::builder()
            .enable_tools()
            .enable_resources()
            .enable_skills()
            .build();
        ServerConfig::new(capabilities)
            .with_server_info(
                Implementation::new("strander", env!("CARGO_PKG_VERSION")).with_title("Strander"),
            )
            .with_instructions(format!(
                "{WHAT_IT_IS}- {BEGIN_BY_LOOKING}\n{}",
                self.rules()
            ))
    }

    async fn initialize(
        &self,
        request: InitializeRequestParams,
        context: RequestContext<RoleServer>,
    ) -> Result<InitializeResult, ErrorData> {
        let mut result = self.negotiate_initialize(&request)?;
        let app = App::new(&request.client_info);
        context.peer.set_peer_info(request);
        result.instructions = Some(self.instructions(app).await);
        Ok(result)
    }

    /// What newer apps ask instead of [`Server::initialize`].
    async fn discover(
        &self,
        context: RequestContext<RoleServer>,
    ) -> Result<DiscoverResult, ErrorData> {
        let mut info = self.get_info();
        if let Some(app) = context.client_info() {
            info.instructions = Some(self.instructions(App::new(&app)).await);
        }
        let versions = self.supported_protocol_versions().into_owned();
        Ok(DiscoverResult::from_server_info(versions, info))
    }

    async fn list_tools(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListToolsResult, ErrorData> {
        if self.offer == Offer::Three {
            return Ok(ListToolsResult::with_all_items(three::tools())
                .with_ttl_ms(FRESH_MS)
                .with_cache_scope(CacheScope::Private));
        }
        let tools = actions::all().into_iter().map(|action| {
            let annotations = ToolAnnotations::with_title(action.title)
                .read_only(action.is_reading)
                .destructive(false)
                .open_world(false);
            Tool::new(action.name, action.description, Arc::new(action.takes))
                .with_title(action.title)
                .with_annotations(annotations)
        });
        Ok(
            ListToolsResult::with_all_items(tools.chain([skills::tool()]).collect())
                .with_ttl_ms(FRESH_MS)
                .with_cache_scope(CacheScope::Private),
        )
    }

    async fn call_tool(
        &self,
        request: CallToolRequestParams,
        context: RequestContext<RoleServer>,
    ) -> Result<CallToolResponse, ErrorData> {
        let app = context.client_info().map(|app| App::new(&app));
        let mut arguments = request.arguments.unwrap_or_default();
        let mut name = request.name.into_owned();
        if self.offer == Offer::Three {
            match three::asks(&name, arguments) {
                Asks::Answer(answer) => return Ok(result_of(answer).into()),
                Asks::Call(action, with) => (name, arguments) = (action, with),
            }
        }
        if name == skills::READ_GUIDE {
            return Ok(result_of(skills::guide(&arguments)).into());
        }
        let call = self
            .strander
            .call(app.unwrap_or_default(), &name, arguments);
        let result = tokio::select! {
            // Dropping the call tells Strander that nobody waits for it.
            () = context.ct.cancelled() => Err("The call was cancelled.".to_owned()),
            result = call => result,
        };
        Ok(result_of(result).into())
    }

    async fn list_skills(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListSkillsResult, ErrorData> {
        Ok(ListSkillsResult::with_all_items(skills::all())
            .with_ttl_ms(FRESH_MS)
            .with_cache_scope(CacheScope::Private))
    }

    async fn get_skill(
        &self,
        request: GetSkillRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<GetSkillResult, ErrorData> {
        let (skill, _) = skills::find(&request.uri).ok_or_else(no_skill)?;
        Ok(GetSkillResult::new(skill)
            .with_ttl_ms(FRESH_MS)
            .with_cache_scope(CacheScope::Private))
    }

    async fn read_resource(
        &self,
        request: ReadResourceRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<ReadResourceResponse, ErrorData> {
        let (_, text) = skills::find(&request.uri).ok_or_else(no_skill)?;
        let contents = ResourceContents::text(text, request.uri).with_mime_type("text/markdown");
        Ok(ReadResourceResult::new(vec![contents])
            .with_ttl_ms(FRESH_MS)
            .with_cache_scope(CacheScope::Private)
            .into())
    }
}

fn result_of(says: Result<String, String>) -> CallToolResult {
    match says {
        Ok(text) => CallToolResult::success(vec![ContentBlock::text(text)]),
        Err(why) => CallToolResult::error(vec![ContentBlock::text(why)]),
    }
}

fn no_skill() -> ErrorData {
    ErrorData::invalid_params("Strander has no such skill.", None)
}
