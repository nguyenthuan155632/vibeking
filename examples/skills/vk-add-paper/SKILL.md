---
name: vk-add-paper
description: "Load when the user asks to add, import, compile, or ingest a research paper/PDF into VibeKing, especially when they mention vk-add-paper, ARA, claims, evidence, figures, tables, or paper-to-VK knowledge resources."
compatibility: VibeKing CLI configured at `~/.vibeking/vkcli.conf`
version: 0.1.1
last_updated: 2026-06-10
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash
  - Glob
  - Grep
tags:
  - vibeking
  - paper-ingestion
  - research
  - ara
---

# vk-add-paper

## Goal

Turn a research paper into an VibeKing-ready structured resource, then complete ingestion with `vk add-resource`. The job is not done until the generated artifact directory has been validated and submitted to VibeKing.

## Inputs

- Required: a paper source, usually a local PDF path or paper URL.
- Optional: output directory, VibeKing target URI, domain notes, related repo/source files, and whether to wait for VK processing.
- If the paper source is missing or inaccessible, ask for it before starting.

## Workflow

1. Read the paper completely, including appendices and all numbered figures/tables.
2. Compile an ARA-style artifact directory using `references/ara-compiler-profile.md`.
3. Validate the artifact with `scripts/validate_ara.py`.
4. Fix validation failures unless the user explicitly accepts them.
5. Ingest the validated artifact directory with `vk add-resource` directly.
6. Confirm the target with `vk stat`/`vk tree` and return the artifact path, VK target/root URI, validation result, ingest result, and any unresolved gaps.

## Output Contract

The generated artifact must include:

- `PAPER.md`
- `logic/problem.md`, `logic/claims.md`, `logic/concepts.md`, `logic/experiments.md`, `logic/related_work.md`
- `logic/solution/constraints.md`
- `src/environment.md`
- `trace/exploration_tree.yaml`
- `evidence/README.md`
- Markdown plus PNG evidence files for every filed numbered table and figure

The final response must include the `vk add-resource` command result, or the recovery checks proving the target landed despite a broken `--wait`, or the exact blocker that prevented ingestion.

## Verification

Run from this skill directory, or use an absolute path to the validator:

```bash
python3 scripts/validate_ara.py <artifact-dir>
```

Then ingest with the VK CLI:

```bash
vk add-resource <artifact-dir> --to vibe://resources/papers/<slug> --wait
```

Before ingest, use `vk -o json stat <target-uri>` to check whether the target already exists. After ingest, verify with `vk -o json stat <target-uri>` and `vk tree <target-uri>`.

## Permissions

- Writing a new VibeKing resource is allowed when the user asked to add or ingest the paper.
- Ask before intentionally reusing a target URI that may overwrite or replace an existing resource.
- `--skip-validation` may be used only when the user explicitly accepts the listed validation errors.

## Boundaries

- Do not use `vk add-skill`; this skill creates paper resources, not VK skills.
- Do not silently skip `vk add-resource`; if ingestion fails, report the command, error, and recovery path.
- If `vk add-resource --wait` exits with a connection error after creating the target, do not immediately retry the same URI. Run `vk stat`, `vk wait`, `vk observer queue`, and `vk tree` to determine whether ingestion completed.
- Do not invent claims, evidence, source refs, code, numbers, or research history.
- Do not overwrite an explicit existing VK target unless the user asked for that target.
- Mark unsupported or unreadable content as unavailable instead of filling it in.

## Runtime Resources

- Load `references/ara-compiler-profile.md` before compiling the artifact.
- Load `references/vibeking-ingest.md` before running VK ingestion or debugging an ingestion failure.
- Use `scripts/validate_ara.py` for deterministic checks.
