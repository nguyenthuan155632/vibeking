use crate::app::{render_explicit_help_request, resolve_output_format};
use crate::cli::Cli;
use crate::cli::tests::os_args;
use crate::config::Config;
use crate::output::OutputFormat;
use clap::Parser;

#[test]
fn configured_output_is_used_unless_cli_overrides_it() {
    let config = Config {
        output: "json".to_string(),
        ..Config::default()
    };

    assert_eq!(resolve_output_format(None, &config), OutputFormat::Json);
    assert_eq!(
        resolve_output_format(Some(OutputFormat::Table), &config),
        OutputFormat::Table
    );
    let cli = Cli::try_parse_from(["vk", "status"]).unwrap();
    assert_eq!(cli.output, None);

    let invalid_config = Config {
        output: "yaml".to_string(),
        ..Config::default()
    };
    assert_eq!(
        resolve_output_format(None, &invalid_config),
        OutputFormat::Table,
        "repair commands need a safe fallback for invalid persisted output"
    );
}

#[test]
fn only_explicit_clap_help_renders_before_parsing() {
    for args in [
        ["vk", "--help"].as_slice(),
        ["vk", "-h"].as_slice(),
        ["vk", "status", "--help"].as_slice(),
        ["vk", "system", "wait", "-h"].as_slice(),
    ] {
        assert!(
            render_explicit_help_request(&os_args(args)).is_some(),
            "{args:?} should render explicit help"
        );
    }

    for args in [
        ["vk", "status"].as_slice(),
        ["vk", "task"].as_slice(),
        ["vk", "-help"].as_slice(),
        ["vk", "--account", "--help", "status"].as_slice(),
    ] {
        assert!(
            render_explicit_help_request(&os_args(args)).is_none(),
            "{args:?} should not render explicit help"
        );
    }
}
