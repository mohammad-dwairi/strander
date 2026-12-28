use strander_lib::commands::error::CommandError;

use crate::support::{HOME, SECRETS, log_folder, logged};

#[test]
fn should_log_the_cause_of_an_internal_error_masked_under_its_id() {
    log_folder();
    SECRETS.register("s3cr3t-of-a-service");

    let error = CommandError::internal(format!(
        "refresh with s3cr3t-of-a-service failed in {HOME}/Strander"
    ));

    let page = serde_json::to_value(&error).unwrap();
    let id = page["details"]["id"].as_str().expect("an id");
    let line = logged()
        .into_iter()
        .find(|line| line["message"].as_str().is_some_and(|m| m.contains(id)))
        .expect("the cause is logged under the id");
    assert_eq!(line["level"], "ERROR");
    assert_eq!(
        line["message"],
        format!("Internal error {id}: refresh with [masked] failed in ~/Strander")
    );
}
