use crate::cli::preprocess::{
    CliInvocation, find_command_index, named_compile_conflict, plain_help_misuse,
    pre_parse_requires_cli_config_file, preprocess_privacy_args,
};
use crate::cli::tests::os_args;
use crate::output::OutputFormat;

#[test]
fn named_compile_conflicts_even_when_option_values_are_missing() {
    for args in [
        os_args(&["vk", "compile", "--compile-name", "--from"]),
        os_args(&["vk", "compile", "--compile-name", "jj", "--from"]),
    ] {
        assert_eq!(named_compile_conflict(&args), Some("--from"));
    }
}

#[test]
fn pre_parse_output_options_preserve_json_config_errors() {
    for args in [
        os_args(&["vk", "ls", "--output", "json", "--compact=false"]),
        os_args(&["vk", "ls", "-ojson"]),
        os_args(&["vk", "ls", "-o=json"]),
    ] {
        assert_eq!(CliInvocation::parse(args).output, OutputFormat::Json);
    }
}

#[test]
fn pre_parse_config_gate_catches_incomplete_known_server_commands() {
    for args in [
        &["vk", "find"][..],
        &["vk", "task", "status"],
        &["vk", "task", "cancel"],
        &["vk", "task", "watch", "show"],
        &["vk", "config", "validate"],
        &["vk", "config", "show"],
        &["vk", "system", "consistency"],
        &["vk", "admin", "list-accounts"],
    ] {
        assert!(
            pre_parse_requires_cli_config_file(&os_args(args)),
            "{args:?} should require vkcli.conf before Clap positional validation"
        );
    }
}

#[test]
fn pre_parse_config_gate_covers_known_top_level_server_commands() {
    for command in [
        "add-resource",
        "add-skill",
        "ls",
        "tree",
        "mkdir",
        "rm",
        "mv",
        "stat",
        "read",
        "abstract",
        "overview",
        "write",
        "get",
        "find",
        "search",
        "grep",
        "glob",
        "add-memory",
        "export",
        "backup",
        "import",
        "restore",
        "tui",
        "wait",
        "status",
        "health",
        "reindex",
    ] {
        assert!(
            pre_parse_requires_cli_config_file(&os_args(&["vk", command])),
            "{command} should require vkcli.conf before Clap validation"
        );
    }
}

#[test]
fn pre_parse_config_gate_covers_known_group_server_commands() {
    let cases: &[&[&str]] = &[
        &["vk", "config", "show"],
        &["vk", "config", "validate"],
        &["vk", "task", "status"],
        &["vk", "task", "cancel"],
        &["vk", "task", "list"],
        &["vk", "task", "watch"],
        &["vk", "task", "watch", "ls"],
        &["vk", "task", "watch", "show"],
        &["vk", "task", "watch", "rm"],
        &["vk", "task", "watch", "pause"],
        &["vk", "task", "watch", "resume"],
        &["vk", "task", "watch", "update"],
        &["vk", "task", "watch", "trigger"],
        &["vk", "admin", "create-account"],
        &["vk", "admin", "list-accounts"],
        &["vk", "admin", "delete-account"],
        &["vk", "admin", "register-user"],
        &["vk", "admin", "list-users"],
        &["vk", "admin", "create-group"],
        &["vk", "admin", "list-groups"],
        &["vk", "admin", "list-group-members"],
        &["vk", "admin", "add-group-member"],
        &["vk", "admin", "remove-group-member"],
        &["vk", "admin", "delete-group"],
        &["vk", "admin", "remove-user"],
        &["vk", "admin", "set-role"],
        &["vk", "admin", "regenerate-key"],
        &["vk", "admin", "set-account-settings"],
        &["vk", "system", "wait"],
        &["vk", "system", "status"],
        &["vk", "system", "health"],
        &["vk", "system", "consistency"],
        &["vk", "system", "crypto"],
        &["vk", "system", "crypto", "init-key"],
        &["vk", "session", "new"],
        &["vk", "session", "list"],
        &["vk", "session", "get"],
        &["vk", "session", "get-session-context"],
        &["vk", "session", "get-session-archive"],
        &["vk", "session", "delete"],
        &["vk", "session", "add-message"],
        &["vk", "session", "add-messages"],
        &["vk", "session", "commit"],
        &["vk", "privacy", "categories"],
        &["vk", "privacy", "tree"],
        &["vk", "privacy", "list"],
        &["vk", "privacy", "get"],
        &["vk", "privacy", "reference"],
        &["vk", "privacy", "resolve"],
        &["vk", "privacy", "upsert"],
        &["vk", "privacy", "versions"],
        &["vk", "privacy", "version"],
        &["vk", "privacy", "activate"],
        &["vk", "privacy", "delete"],
        &["vk", "privacy", "scan"],
        &["vk", "observer", "queue"],
        &["vk", "observer", "vectordb"],
        &["vk", "observer", "models"],
        &["vk", "observer", "retrieval"],
        &["vk", "observer", "filesystem"],
        &["vk", "observer", "system"],
        &["vk", "skills", "add"],
        &["vk", "skills", "list"],
        &["vk", "skills", "ls"],
        &["vk", "skills", "find"],
        &["vk", "skills", "show"],
        &["vk", "skills", "update"],
        &["vk", "skills", "remove"],
        &["vk", "skills", "rm"],
        &["vk", "skills", "delete"],
    ];

    for args in cases {
        assert!(
            pre_parse_requires_cli_config_file(&os_args(args)),
            "{args:?} should require vkcli.conf before Clap validation"
        );
    }

    assert!(
        pre_parse_requires_cli_config_file(&preprocess_privacy_args(os_args(&[
            "vk", "privacy", "skill", "demo",
        ]))),
        "privacy shortcut should require vkcli.conf after preprocessing"
    );
}

#[test]
fn pre_parse_config_gate_respects_aliases_and_valid_help_values() {
    for args in [
        &["vk", "list"][..],
        &["vk", "delete"],
        &["vk", "rename"],
        &["vk", "lang", "en"],
    ] {
        let expected = args[1] != "lang";
        assert_eq!(
            pre_parse_requires_cli_config_file(&os_args(args)),
            expected,
            "{args:?} pre-parse gate mismatch"
        );
    }
}

#[test]
fn pre_parse_config_gate_allows_non_server_and_unknown_commands() {
    for args in [
        &["vk", "con"][..],
        &["vk", "task", "nope"],
        &["vk", "config"],
        &["vk", "config", "switch"],
        &["vk", "config", "switch", "prod"],
        &["vk", "config", "list"],
        &["vk", "config", "delete", "prod"],
        &["vk", "config", "add", "custom", "--api-key-stdin"],
        &["vk", "config", "edit", "prod", "--activate"],
        &["vk", "config", "setup-cli"],
        &["vk", "skills", "validate", "./skills/foo"],
        &["vk", "skills", "validate", "./skills/foo", "--strict"],
        &["vk", "version"],
    ] {
        assert!(
            !pre_parse_requires_cli_config_file(&os_args(args)),
            "{args:?} should not be gated before Clap parsing"
        );
    }
}

#[test]
fn find_command_index_skips_root_value_options() {
    assert_eq!(
        find_command_index(&os_args(&[
            "vk",
            "--output",
            "json",
            "--account=acme",
            "--actor-peer-id",
            "peer-a",
            "privacy",
            "sample-policy",
        ])),
        Some(6)
    );
    assert_eq!(
        find_command_index(&os_args(&["vk", "--compact", "privacy", "sample-policy"])),
        Some(2)
    );
    assert_eq!(
        find_command_index(&os_args(&["vk", "-c", "false", "privacy", "sample-policy"])),
        Some(3)
    );
}

#[test]
fn plain_help_is_rejected_for_top_level_group_and_structured_leaf_commands() {
    for (args, expected_help) in [
        (vec!["vk", "help"], "vk --help"),
        (vec!["vk", "config", "help"], "vk config --help"),
        (vec!["vk", "task", "help"], "vk task --help"),
        (vec!["vk", "admin", "help"], "vk admin --help"),
        (vec!["vk", "ls", "help"], "vk ls --help"),
        (vec!["vk", "tree", "help"], "vk tree --help"),
        (vec!["vk", "read", "help"], "vk read --help"),
        (
            vec!["vk", "task", "status", "help"],
            "vk task status --help",
        ),
        (
            vec!["vk", "system", "consistency", "help"],
            "vk system consistency --help",
        ),
    ] {
        let misuse = plain_help_misuse(&os_args(&args))
            .unwrap_or_else(|| panic!("{args:?} should be plain-help misuse"));
        assert_eq!(misuse.help_command, expected_help);
    }
}

#[test]
fn plain_help_is_allowed_as_free_form_user_input() {
    for args in [
        vec!["vk", "find", "help"],
        vec!["vk", "search", "help"],
        vec!["vk", "grep", "help"],
        vec!["vk", "glob", "help"],
        vec!["vk", "add-memory", "help"],
        vec!["vk", "add-resource", "help"],
        vec!["vk", "add-skill", "help"],
    ] {
        assert!(
            plain_help_misuse(&os_args(&args)).is_none(),
            "{args:?} should remain normal user input"
        );
    }
}

#[test]
fn plain_help_ignores_option_values() {
    assert!(
        plain_help_misuse(&os_args(&[
            "vk",
            "read",
            "--account",
            "help",
            "vibe://resource",
        ]))
        .is_none()
    );
    assert!(plain_help_misuse(&os_args(&["vk", "grep", "--uri", "help", "TODO",])).is_none());

    for args in [
        &["vk", "mkdir", "--description", "help", "vibe://notes"][..],
        &[
            "vk",
            "write",
            "vibe://notes/todo.md",
            "--from-file",
            "help",
        ],
        &[
            "vk",
            "session",
            "add-message",
            "abc",
            "--peer-id",
            "help",
            "--role",
            "user",
            "--content",
            "hi",
        ],
        &[
            "vk",
            "privacy",
            "upsert",
            "cat",
            "target",
            "--values-json",
            "help",
        ],
        &["vk", "admin", "create-account", "acct", "--admin", "help"],
        &["vk", "config", "add", "custom", "--url", "help"],
        &["vk", "task", "list", "--status", "help"],
        &[
            "vk",
            "system",
            "crypto",
            "init-key",
            "--output-file",
            "help",
        ],
    ] {
        assert!(
            plain_help_misuse(&os_args(args)).is_none(),
            "{args:?} should treat help as an option value"
        );
    }
}
