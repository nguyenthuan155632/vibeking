# Add a project

How to load a code repository into VibeKing and use it from Claude Code or
Cursor. All commands run on your own machine.

## Before you start

1. The server is running and healthy:

   ```bash
   cd /path/to/vibeking
   .venv/bin/vk start               # runs in the background
   .venv/bin/vk status
   ```

2. `vk` is on your path (add this line to `~/.zshrc`):

   ```bash
   alias vk=/path/to/vibeking/.venv/bin/vk
   ```

3. The plugin knows where the server is (once per machine):

   ```bash
   mkdir -p ~/.vibeking
   [ -f ~/.vibeking/vkcli.conf ] || echo '{"url": "http://127.0.0.1:1999"}' > ~/.vibeking/vkcli.conf
   chmod 600 ~/.vibeking/vkcli.conf
   ```

## 1. Try a small part first

An import does two kinds of work for every file and directory:

| Work | Done by | Costs money |
|---|---|---|
| Summaries (abstract and overview) | the VLM in `vk.conf` | yes, if the VLM is a paid API |
| Vectors for search | the embedding model in `vk.conf` | no, if it runs locally |

Import one folder first to see the speed and the cost on your setup:

```bash
vk add-resource /path/to/project/docs \
  --to vibe://resources/my-project-docs --progress --wait
vk observer models      # calls and tokens used so far
```

Remove it again with `vk rm vibe://resources/my-project-docs -r` if you do not
want to keep it.

## 2. Import the project

```bash
vk add-resource /path/to/project \
  --to vibe://resources/my-project \
  --exclude "*.svg,*.png,*.jpg,*.csv,*.xlsx" \
  --progress --wait
```

What is sent: only files the server would keep. Paths matched by `.gitignore`,
dot files, dot directories, symlinks, and directories such as `.git`,
`node_modules`, `dist`, `build` and `target` are left out before the upload.
Use `--ignore-dirs "db/fixture,spec/fixtures"` to drop more directories, and
`--no-gitignore` to send everything.

Choose the processing mode by what you need:

| Mode | Flag | What you get | Model calls |
|---|---|---|---|
| Full (default) | none | summaries for every file and directory, and search | one or more per file and directory |
| Vectors only | `--processing-mode vectors_only` | search only, no summaries | none to the VLM |

`--wait` returns when the server has finished. You can press Ctrl+C at any
time: the server keeps working. To really stop the work, stop the server.

## 3. Watch progress and cost

```bash
vk observer queue       # Semantic-Nodes = summaries, Embedding = vectors
vk observer models      # calls and tokens per model
vk task list            # the import task and its errors
```

The paid part is over when `Semantic-Nodes` shows 0 pending and 0 in progress
and the token count in `vk observer models` stops growing. After that only the
embedding queue is left.

## 4. Check the result

```bash
vk ls vibe://resources/my-project
vk overview vibe://resources/my-project
vk find "where are orders created" -u vibe://resources/my-project
```

Or open `http://127.0.0.1:1999/studio`. Search results are complete only after
the embedding queue is empty.

## 5. Connect Claude Code or Cursor

From the vibeking directory:

```bash
# Claude Code
claude plugin marketplace add "$(pwd)/examples/agent-hook-plugin"
claude plugin install vibeking-memory@vibeking

# Cursor
node examples/agent-hook-plugin/scripts/install.mjs --dry-run
node examples/agent-hook-plugin/scripts/install.mjs
```

Then open the client in your project as usual. The plugin gives the agent
tools to find and read context, and saves each session as memory.

## 6. Keep it up to date

Run the same `vk add-resource` command again after larger changes. Importing to
an existing target updates it: the server compares file contents with what it
already has and plans work for the differences. Or add `--watch-interval 60` to the import so
the server checks the source every 60 minutes. Each refresh calls the models
for the files that changed.

## How long it takes and how to make it faster

One measured import, as a reference: a Rails repository with about 6,900
tracked files (120 MB), a hosted VLM and a 4B-parameter embedding model
running locally in Ollama on a laptop.

| Step | Result |
|---|---|
| Selecting files (after the `.gitignore` filter) | 0.3 seconds |
| Summaries | about 8,300 jobs in 11 minutes, 3,700 VLM calls, 4.6 million tokens |
| Vectors | about 8,600 items at 65 per minute, a little over 2 hours |

Before the `.gitignore` filter existed, the same directory held 69 GB of
ignored files and the upload step alone did not finish.

What helps, most effective first:

1. **Send less.** Exclude fixtures, generated files, images and data dumps with
   `--exclude` and `--ignore-dirs`. Every file left out saves a summary and a
   vector.
2. **Skip summaries when you only need search.** `--processing-mode
   vectors_only` makes no VLM calls at all.
3. **Use a smaller embedding model if vectors are the slow part.** A local
   embedding model with billions of parameters is slow on a laptop. Choose the
   model before the first import: changing it later means building every
   vector again.
4. **Tune concurrency in `~/.vibeking/vk.conf`** (restart the server after a
   change, and not during an import):

   | Key | Default | Meaning |
   |---|---|---|
   | `vlm.max_concurrent` | 32 | summary calls running at once; lower it if the provider returns rate-limit errors |
   | `embedding.max_concurrent` | 10 | embedding requests running at once |
   | `embedding.dense.batch_size` | 32 | texts per embedding request |

   A local Ollama serves a limited number of requests at once, so a higher
   `embedding.max_concurrent` helps only if Ollama is allowed to run requests
   in parallel (`OLLAMA_NUM_PARALLEL`) and the machine has memory for it.
5. **Pick a cheaper or faster VLM for summaries.** Summaries are short texts;
   they do not need the strongest model.

## Read the server log

By default the server logs to its terminal. To write a file instead, add this
to `~/.vibeking/vk.conf` and restart the server:

```json
"log": { "output": "/Users/you/.vibeking/server.log" }
```
