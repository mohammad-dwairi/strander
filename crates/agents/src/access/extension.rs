use std::io::{Cursor, Write};

use serde_json::json;
use zip::write::{SimpleFileOptions, ZipWriter};

use super::Helper;

/// What an app installs in the place of a command, for apps that take no command such as Claude Desktop: an MCP bundle
/// (<https://github.com/modelcontextprotocol/mcpb>). Nothing in it can run. It names the helper of this Strander, which the app
/// then starts, so a new version of Strander needs no new one.
#[derive(Debug, Clone, PartialEq)]
pub struct Extension {
    pub file_name: String,
    pub bytes: Vec<u8>,
}

impl Helper {
    /// The extension that starts this helper. `icon` is a PNG.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be packed.
    pub fn extension(&self, icon: &[u8]) -> std::io::Result<Extension> {
        let mut manifest = json!({
            "manifest_version": "0.3",
            // Without a `display_name`, because Claude Desktop keeps a server under that one first. Under this name it is the
            // same server as one that the person added to its settings by hand, and never a second one beside it.
            "name": self.name,
            "version": env!("CARGO_PKG_VERSION"),
            "description": "Read and change what is in Strander, once you allow it there.",
            "long_description": "Strander has to be open on this Mac. It asks you once before the app can do anything.",
            "author": { "name": "Strander" },
            "icon": "icon.png",
            "server": {
                "type": "binary",
                "entry_point": self.path,
                "mcp_config": { "command": self.path, "args": [] },
            },
            "tools_generated": true,
        });
        if let Some(profile) = &self.profile {
            manifest["server"]["mcp_config"]["env"] = json!({ "STRANDER_PROFILE": profile });
        }
        let mut file = ZipWriter::new(Cursor::new(Vec::new()));
        for (name, bytes) in [
            ("manifest.json", manifest.to_string().as_bytes()),
            ("icon.png", icon),
        ] {
            file.start_file(name, SimpleFileOptions::default())?;
            file.write_all(bytes)?;
        }
        Ok(Extension {
            file_name: format!("{}.mcpb", self.name),
            bytes: file.finish()?.into_inner(),
        })
    }
}

#[cfg(test)]
mod tests {
    use serde_json::Value;
    use zip::ZipArchive;

    use super::*;

    const PATH: &str = "/Applications/My Apps/Strander.app/Contents/MacOS/strander-mcp";

    fn manifest(extension: Extension) -> Value {
        let mut file = ZipArchive::new(Cursor::new(extension.bytes)).unwrap();
        serde_json::from_reader(file.by_name("manifest.json").unwrap()).unwrap()
    }

    #[test]
    fn should_start_the_helper_and_have_nothing_else_in_it() {
        let helper = Helper::new(PATH.into(), None, "io.dwairi.strander");

        let extension = helper.extension(b"icon").unwrap();

        assert_eq!(extension.file_name, "strander.mcpb");
        let file = ZipArchive::new(Cursor::new(&extension.bytes)).unwrap();
        let names: Vec<_> = file.file_names().map(Result::unwrap).collect();
        assert_eq!(names, ["manifest.json", "icon.png"]);
        let manifest = manifest(extension);
        assert_eq!(manifest["name"], "strander");
        assert_eq!(manifest.get("display_name"), None);
        let starts = json!({ "command": PATH, "args": [] });
        assert_eq!(manifest["server"]["mcp_config"], starts);
    }

    #[test]
    fn should_name_the_profile_and_be_another_one_there() {
        let helper = Helper::new(PATH.into(), Some("dev".into()), "io.dwairi.strander");

        let extension = helper.extension(b"icon").unwrap();

        assert_eq!(extension.file_name, "strander-dev.mcpb");
        let manifest = manifest(extension);
        assert_eq!(manifest["name"], "strander-dev");
        assert_eq!(
            manifest["server"]["mcp_config"]["env"],
            json!({ "STRANDER_PROFILE": "dev" })
        );
    }
}
