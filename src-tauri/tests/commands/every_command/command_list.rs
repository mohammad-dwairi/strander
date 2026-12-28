//! The commands are listed in four places: their functions, the handler, the manifest in `build.rs` and the
//! capabilities. These tests read each list from its source and fail when they disagree.
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

use syn::punctuated::Punctuated;
use syn::{Expr, Item, Lit, Meta, Stmt, Token};

use crate::every_command::COMMANDS;

fn source(path: &str) -> syn::File {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join(path);
    let text = fs::read_to_string(&path).unwrap_or_else(|error| panic!("{path:?}: {error}"));
    syn::parse_file(&text).unwrap_or_else(|error| panic!("{path:?}: {error}"))
}

/// The names in `COMMANDS` in `build.rs`.
fn manifest() -> BTreeSet<String> {
    let list = source("build.rs")
        .items
        .into_iter()
        .find_map(|item| match item {
            Item::Const(constant) if constant.ident == "COMMANDS" => Some(*constant.expr),
            _ => None,
        })
        .expect("build.rs has a `COMMANDS` list");
    let Expr::Reference(reference) = list else {
        panic!("`COMMANDS` is `&[...]`")
    };
    let Expr::Array(array) = *reference.expr else {
        panic!("`COMMANDS` is `&[...]`")
    };
    array
        .elems
        .into_iter()
        .map(|element| match element {
            Expr::Lit(syn::ExprLit {
                lit: Lit::Str(name),
                ..
            }) => name.value(),
            _ => panic!("`COMMANDS` holds string literals only"),
        })
        .collect()
}

/// The commands `generate_handler!` registers in `commands::handler`.
fn handler() -> BTreeSet<String> {
    let function = source("src/commands/mod.rs")
        .items
        .into_iter()
        .find_map(|item| match item {
            Item::Fn(function) if function.sig.ident == "handler" => Some(function),
            _ => None,
        })
        .expect("`commands::handler` exists");
    let mac = match function.block.stmts.last() {
        Some(Stmt::Expr(Expr::Macro(expr), None)) => expr.mac.clone(),
        Some(Stmt::Macro(statement)) => statement.mac.clone(),
        _ => panic!("`commands::handler` returns `generate_handler![...]`"),
    };
    mac.parse_body_with(Punctuated::<syn::Path, Token![,]>::parse_terminated)
        .expect("`generate_handler!` lists paths")
        .into_iter()
        .map(|path| path.segments.last().unwrap().ident.to_string())
        .collect()
}

/// Every file of Rust in a folder and in the ones in it.
fn files_in(folder: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            files.extend(files_in(&path));
        } else if path.extension().is_some_and(|ending| ending == "rs") {
            files.push(path);
        }
    }
    files
}

/// Every function marked `#[tauri::command]` under `src/commands`, and whether it runs off the main thread.
fn defined() -> Vec<(String, bool)> {
    let crate_folder = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut functions = Vec::new();
    for path in files_in(&crate_folder.join("src/commands")) {
        let file = source(path.strip_prefix(crate_folder).unwrap().to_str().unwrap());
        for item in file.items {
            let Item::Fn(function) = item else { continue };
            let Some(attribute) = function
                .attrs
                .iter()
                .find(|attribute| attribute.path().segments.last().unwrap().ident == "command")
            else {
                continue;
            };
            let declared_async = match &attribute.meta {
                Meta::List(list) => list.tokens.to_string().contains("async"),
                _ => false,
            };
            let is_async = function.sig.asyncness.is_some() || declared_async;
            functions.push((function.sig.ident.to_string(), is_async));
        }
    }
    functions
}

/// The app's commands that some capability grants, from their permissions `allow-<name with dashes>`.
fn granted() -> BTreeSet<String> {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    let mut names = BTreeSet::new();
    for entry in fs::read_dir(folder).unwrap() {
        let text = fs::read_to_string(entry.unwrap().path()).unwrap();
        let capability: serde_json::Value = serde_json::from_str(&text).unwrap();
        for permission in capability["permissions"].as_array().unwrap() {
            let permission = permission
                .as_str()
                .expect("permissions are named, without scopes");
            if let Some(command) = permission.strip_prefix("allow-") {
                names.insert(command.replace('-', "_"));
            }
        }
    }
    names
}

#[test]
fn should_declare_every_command_async() {
    let functions = defined();

    assert!(!functions.is_empty());
    for (name, is_async) in functions {
        assert!(
            is_async,
            "`{name}` would run on the main thread: make it `async`"
        );
    }
}

#[test]
fn should_list_the_same_commands_everywhere() {
    let manifest = manifest();
    let defined: BTreeSet<_> = defined().into_iter().map(|(name, _)| name).collect();
    let tested: BTreeSet<_> = COMMANDS
        .iter()
        .map(|command| command.name.to_owned())
        .collect();

    assert_eq!(
        handler(),
        manifest,
        "the handler and the manifest in build.rs"
    );
    assert_eq!(defined, manifest, "the command functions and the manifest");
    assert_eq!(
        granted(),
        manifest,
        "the capabilities' grants and the manifest"
    );
    assert_eq!(
        tested, manifest,
        "the commands these tests call and the manifest"
    );
}
