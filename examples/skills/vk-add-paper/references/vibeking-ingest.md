# VibeKing Ingest Contract

`vk-add-paper` must end by importing the generated paper artifact into VibeKing with `vk add-resource`.

## Recommended CLI Flow

```bash
python3 scripts/validate_ara.py <artifact-dir>
vk -o json stat vibe://resources/papers/<slug>
vk add-resource <artifact-dir> --to vibe://resources/papers/<slug> --wait
vk -o json stat vibe://resources/papers/<slug>
vk tree vibe://resources/papers/<slug>
```

If the user did not provide a target URI, derive a stable slug from the paper title, arXiv ID, DOI, or file stem.

The `stat` preflight should return NOT_FOUND for a new target. If it succeeds, ask before overwriting or choose a different target.

## Required Preconditions

- `vk` CLI is installed and configured.
- `~/.vibeking/vkcli.conf` or equivalent environment config is present.
- The artifact directory exists locally.
- Validation passes or the user explicitly accepts the listed validation errors.

## Directory Upload Pitfall

The CLI zips a local directory before upload. `--include`/`--exclude` are request parameters and may not reduce the client-side ZIP payload. If directory upload repeatedly ends with `Could not reach VibeKing` while `vk health` succeeds and single-file imports work, suspect upload timeout or an unstable large directory payload.

Mitigations:

- Keep the VK upload artifact lean: required ARA Markdown/YAML plus filed figure/table PNG evidence.
- Do not duplicate large raw PDFs, source tarballs, or extraction scratch files inside the upload directory unless the user explicitly needs them in VK.
- Keep raw source files in a local `source/` or full `artifact/` working copy and record their paths in `src/environment.md`.
- Optimize evidence PNGs while preserving readability, for example by rendering full pages at 1.5x instead of 2x when that is still legible.
- If needed, create a separate upload copy such as `<artifact-dir>-vk/` rather than mutating the full local artifact.
- `upload.mode = "shared"` can help distributed deployments, but it does not make an oversized directory payload smaller.

If `vk add-resource --wait` exits with a connection error after the target appears, treat it as an interrupted wait, not necessarily a failed ingest. Check:

```bash
vk -o json stat vibe://resources/papers/<slug>
vk wait
vk observer queue
vk tree vibe://resources/papers/<slug>
```

If `stat` shows `isLocked=false`, `count` is nonzero, the queue is empty, and `tree`/`read` can access content, report the ingest as completed with a note that the original `--wait` connection broke. If the target is not visible, shrink the upload payload and retry.

## Reporting

Report:

- artifact directory path
- target URI or returned root URI
- whether `--wait` completed or required recovery checks
- validation summary
- exact error and recovery path if ingestion failed

## Boundaries

- Do not run `vk add-skill` for this workflow.
- Do not delete or overwrite local artifacts as cleanup.
- Do not hide asynchronous ingestion status. If `--wait` is not used, say processing continues in the background.
- Do not invent a successful VK URI when the CLI fails.
