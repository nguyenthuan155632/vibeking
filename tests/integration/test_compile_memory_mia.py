#!/usr/bin/env python3
"""
VibeKing memory-mode compile integration script for the user Mia.

By default it runs every single-type case and the memories root case; each output follows its schema.
The rename and memory_root cases create unique test files directly; the other cases extract memories
from seed conversations. Test data is kept and not cleaned up automatically.
Flow:

  Phase 0 (optional --ingest): replay the Mia conversation to create entities and other memories
  Phase 1: print the memory files in the directory before compile
  Phase 2: trigger compile(skill="memory") and poll the cmp_ task until it finishes
  Phase 3: print the memory files after compile and compare

Usage:
  python tests/integration/test_compile_memory_mia.py --url http://localhost:1999
  python tests/integration/test_compile_memory_mia.py --url http://localhost:1999 --ingest
  python tests/integration/test_compile_memory_mia.py --url http://localhost:1999 \
      --case memory_root --no-ingest
"""

import argparse
import asyncio
import time
import uuid
from dataclasses import dataclass
from datetime import datetime
from posixpath import relpath

from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.table import Table

import vibeking as vk
from vibeking.session.memory.dataclass import MemoryFile, StoredLink
from vibeking.session.memory.utils.memory_file_utils import MemoryFileUtils

try:
    from vibeking_live_auth import API_KEY_HELP, resolve_api_key
except ModuleNotFoundError:  # pytest/package import path
    from tests.integration.vibeking_live_auth import API_KEY_HELP, resolve_api_key

try:
    from test_compressor_v2_mia import _run_ingest_async
except ModuleNotFoundError:  # pytest/package import path
    from tests.integration.test_compressor_v2_mia import _run_ingest_async

# -- Constants ---------------------------------------------------------------

DISPLAY_NAME = "Mia"
DEFAULT_URL = "http://localhost:1999"
PANEL_WIDTH = 78
DEFAULT_API_KEY = None
DEFAULT_ACCOUNT = "default"
DEFAULT_USER = "mia"
DEFAULT_SESSION_ID = "mia-compile-demo"
# Japanese category directory used by the rename round trip.
JAPANESE_PERSON_DIR = "\u4eba\u7269"


@dataclass
class CompileCase:
    """One compile integration case: seed conversations, target type and instruction.

    sessions: each inner list is one conversation, committed on its own (a separate
    extraction batch), so extraction can produce separate entities when needed.
    """

    key: str
    memory_type: str | None
    instruction: str
    sessions: list[list[dict]]
    description: str
    rename_target_prefix: str | None = None
    required_facts: tuple[tuple[str, ...], ...] = ()


# A. Merge: two separate conversations call the same person by two names (Jen / Jennifer Chen).
# The names differ and are never linked, so extraction keeps two entities; compile merges them
# once the instruction says they are the same person.
CASE_MERGE = CompileCase(
    key="merge",
    memory_type="entities",
    instruction=(
        "In the memory store, 'Jen' and 'Jennifer Chen' are actually the same person (Jen is "
        "Jennifer Chen's nickname; she is Mia's college roommate). Merge these two entities into "
        "one, use 'Jennifer Chen' as the canonical name, and keep every separate fact from both "
        "memories (college roommate, generously lent money, UI designer in Tokyo, visiting next "
        "month). Do not merge any other entities."
    ),
    sessions=[
        [
            {
                "user": "Everyone calls my college roommate Jen. She is really generous: last time "
                "I was short on money she lent me some right away, no questions asked.",
                "assistant": "Jen sounds like a reliable friend. A roommate that generous is rare.",
            }
        ],
        [
            {
                "user": "I have a friend named Jennifer Chen. She is a UI designer at an internet "
                "company in Tokyo, and she is coming to visit me next month.",
                "assistant": "Jennifer Chen sounds impressive, a UI designer! Meeting up next month "
                "will be fun.",
            }
        ],
    ],
    description="Two names for the same person; compile merges them (delete one + update the other).",
)

# B. Split: two different people with the same name (both called "Lin"). The entity URI is
# category/name, so the same name lands in one file and extraction has to put both people in
# person/lin.md; compile splits it into two.
CASE_SPLIT = CompileCase(
    key="split",
    memory_type="entities",
    instruction=(
        "The memory 'Lin' actually mixes two different people: Lin, Mia's colleague in the "
        "marketing department, and Lin, Mia's fitness coach. Split them into two separate "
        "entities, keep each person's own facts, and use names that tell them apart (for example "
        "'colleague Lin' and 'coach Lin'). Do not combine different people."
    ),
    sessions=[
        [
            {
                "user": "My colleague Lin works in marketing. He loves joking around and keeps the "
                "whole office in a good mood.",
                "assistant": "Work must be fun with a colleague like that. Lin sounds great at "
                "lifting the mood.",
            },
            {
                "user": "Also, my coach at the gym is also called Lin. He is very professional and "
                "fixed my squat form.",
                "assistant": "Coach Lin sounds very professional. Good form matters a lot and "
                "prevents injuries.",
            },
        ],
    ],
    description="Two people with the same name end up in one file; compile splits them (add a new entity + update/delete the original).",
)

# C. Dedup/edit: several conversations repeat the same fact about one person in different
# words, so extraction builds up wordy, repeated text; compile trims it in place (the file
# gets smaller, nothing is added or deleted).
CASE_DEDUP = CompileCase(
    key="dedup",
    memory_type="entities",
    instruction=(
        "The memory about 'Max' has many repeated, wordy and redundant statements. Without losing "
        "any separate fact, trim and deduplicate it in place so the content is more compact. Do "
        "not merge or delete any other entity."
    ),
    sessions=[
        [
            {
                "user": "My childhood friend Max is a really good guy, truly super nice, extremely "
                "loyal to his friends, a very generous person.",
                "assistant": "Max sounds like a childhood friend who really values friendship.",
            }
        ],
        [
            {
                "user": "Max is really loyal, always there for his buddies, super generous, and "
                "whenever someone has trouble he is the first to show up.",
                "assistant": "A friend that loyal is rare. It is reassuring to have him around "
                "when things go wrong.",
            }
        ],
    ],
    description="The same entity repeats the same statements; compile trims them in place (update, smaller file).",
)

CASE_RENAME = CompileCase(
    key="rename",
    memory_type="entities",
    instruction=(
        "Rename the directory and file name of the person '{source_name}' to English: use the "
        "directory person and the file name {target_name}.md. Keep the facts that she is a "
        "photography teacher, lives in Kyoto, specializes in landscape photography, and takes "
        "Mia to Arashiyama in October to practice long exposure. Do not create duplicate "
        "entities or change other entities."
    ),
    sessions=[],
    description=(
        "Round-trip rename of the directory and file name between Japanese and English; each step "
        "adds the new URI, deletes the old URI and migrates relation links."
    ),
    rename_target_prefix="photo_teacher",
    required_facts=(
        ("\u5199\u771fの\u5148\u751f", "photography teacher"),
        ("\u4eac\u90fd", "kyoto"),
        ("\u98a8\u666f\u5199\u771f", "landscape photography"),
        ("\u5341\u6708", "10\u6708", "october"),
        ("\u5d50\u5c71", "arashiyama"),
        ("\u9577\u6642\u9593\u9732\u5149", "\u9577\u79d2\u9732\u5149", "long exposure"),
    ),
)

# E. A different memory type: compile preferences instead of entities, to check that compile
# works for other schemas.
CASE_PREFERENCES = CompileCase(
    key="preferences",
    memory_type="preferences",
    instruction=(
        "Organize Mia's preference memories: merge clearly duplicated or conflicting preferences, "
        "keep every separate preference fact, and make the set clear and free of redundancy. Do "
        "not force together preferences about different things."
    ),
    sessions=[
        [
            {
                "user": "When I eat ramen I like extra vinegar and sesame paste. Also I can't "
                "handle much spice, so mild or only a little spicy is best.",
                "assistant": "Got it: extra vinegar, extra sesame paste, and not too spicy. That "
                "suits your taste.",
            }
        ],
        [
            {
                "user": "One more thing: I really can't eat food that is too spicy. Mildly spicy "
                "is my limit, and I always want lots of sesame paste.",
                "assistant": "Okay, mildly spicy at most and plenty of sesame paste. I'll remember.",
            }
        ],
    ],
    description="Organize the preferences type to check that compile works for a non-entities schema too.",
)

CASE_MEMORY_ROOT = CompileCase(
    key="memory_root",
    memory_type=None,
    instruction=(
        "Do two things in this compile: rename the file of the person '{source_name}' to "
        "{target_name}.md, still in the person directory, keeping the facts that she is a pottery "
        "teacher in Mashiko who teaches celadon wheel throwing; and trim the preference "
        "'{topic}' in place, removing repeated statements while keeping the facts that Mia likes "
        "small-group classes, at most six people per class, so the teacher can give individual "
        "guidance, and that she likes {source_name}'s classes. Keep the course materials link, do "
        "not delete the preference, do not change other memories, and do not merge different people."
    ),
    sessions=[],
    description="One memories-root compile renames an entity and trims a preference; checks root files and cross-type links.",
    required_facts=(
        ("pottery teacher", "ceramics teacher"),
        ("mashiko",),
        ("celadon",),
        ("wheel throwing", "wheel-throwing"),
    ),
)


CASES: dict[str, CompileCase] = {
    CASE_MERGE.key: CASE_MERGE,
    CASE_SPLIT.key: CASE_SPLIT,
    CASE_DEDUP.key: CASE_DEDUP,
    CASE_RENAME.key: CASE_RENAME,
    CASE_PREFERENCES.key: CASE_PREFERENCES,
    CASE_MEMORY_ROOT.key: CASE_MEMORY_ROOT,
}

console = Console()


def _memory_dir(user: str, memory_type: str | None) -> str:
    root = f"vibe://user/{user}/memories"
    return f"{root}/{memory_type}" if memory_type else root


def _case_directory(args, case: CompileCase) -> str:
    directory = (args.to or _memory_dir(args.user, case.memory_type)).rstrip("/")
    if case.key == "memory_root" and directory != _memory_dir(args.user, None):
        raise ValueError("--to for the memory_root case must be the current user's memories root")
    if case.rename_target_prefix and directory.rsplit("/", 1)[-1] != "entities":
        raise ValueError(
            "--to for the rename case must be the entities directory, not the memories root"
        )
    return directory


def _unique_rename_names(case: CompileCase) -> tuple[str, str]:
    token = uuid.uuid4().hex[:8]
    surnames = (
        "サトウ",
        "スズキ",
        "タカハシ",
        "タナカ",
        "ワタナベ",
        "イトウ",
        "ヤマモト",
        "ナカムラ",
    )
    given_names = ("ハルカ", "ユイ", "アオイ", "ミサキ", "サクラ", "ヒナ", "リン", "メイ")
    suffixes = ("コ", "ミ", "カ", "ナ", "エ", "ホ", "ノ", "ネ")
    source_name = (
        surnames[int(token[:2], 16) % len(surnames)]
        + "・"
        + given_names[int(token[2:4], 16) % len(given_names)]
        + suffixes[int(token[4:6], 16) % len(suffixes)]
        + suffixes[int(token[6:8], 16) % len(suffixes)]
    )
    return (
        source_name,
        f"{case.rename_target_prefix}_{token}",
    )


# -- Add seed conversations for a case (one commit each) so extraction creates entities --


async def _ingest_case_sessions(
    client,
    case: CompileCase,
    wait_seconds: float,
) -> None:
    """Open and commit a separate session per conversation so each extraction creates its own entities."""
    base_time = datetime(2023, 4, 9, 20, 0)
    for idx, turns in enumerate(case.sessions):
        session = await client.create_session()
        session_id = session.get("session_id")
        console.print(f"  Session[{idx + 1}]: [bold cyan]{session_id}[/bold cyan]")

        # Give each conversation a different session time to further separate extraction batches.
        session_time_str = base_time.replace(day=base_time.day + idx).isoformat()
        for turn in turns:
            user_text = turn["user"]
            assistant_text = turn["assistant"]
            await client.add_message(
                session_id,
                role="user",
                parts=[{"type": "text", "text": user_text}],
                options={"created_at": session_time_str},
            )
            await client.add_message(
                session_id,
                role="assistant",
                parts=[{"type": "text", "text": assistant_text}],
                options={"created_at": session_time_str},
            )

        console.print(
            f"  [yellow]Committing seed conversation Session[{idx + 1}] (triggers memory extraction)...[/yellow]"
        )
        commit_result = await client.commit_session(session_id)
        task_id = commit_result.get("task_id")
        console.print(f"  [bold cyan]trace_id: {commit_result.get('trace_id')}[/bold cyan]")
        if not task_id:
            raise AssertionError(f"Seed conversation commit returned no task_id: {commit_result}")
        while True:
            task = await client.get_task(task_id)
            if not task or task.get("status") in ("completed", "failed", "cancelled"):
                break
            await asyncio.sleep(1)
        if not task or task.get("status") != "completed" or task.get("error"):
            raise AssertionError(f"Seed conversation extraction failed: {task}")
        console.print("  [green]Extraction completed[/green]")
        await client.wait_processed()
    if wait_seconds > 0:
        await asyncio.sleep(wait_seconds)


# -- List the memory files in a directory --------------------------------------


async def _snapshot_memory_dir(client, directory: str) -> list[dict]:
    """Recursively list the .md files in a memory directory (skipping .overview.md / .abstract.md)."""
    files: list[dict] = []
    entries = await client.ls(
        directory,
        recursive=True,
        output="original",
        show_all_hidden=False,
        node_limit=1000,
    )
    if len(entries or []) >= 1000:
        raise AssertionError(
            f"Directory snapshot may be truncated and cannot be fully verified: {directory}"
        )

    for entry in entries or []:
        if not isinstance(entry, dict):
            continue
        if entry.get("isDir"):
            continue
        uri = str(entry.get("uri", ""))
        name = str(entry.get("name", ""))
        if not uri.endswith(".md"):
            continue
        if name in {".overview.md", ".abstract.md"} or uri.endswith(
            ("/.overview.md", "/.abstract.md")
        ):
            continue
        files.append(entry)
    return files


def _render_snapshot(title: str, directory: str, files: list[dict]) -> None:
    table = Table(title=title, box=box.ROUNDED, show_header=True, header_style="bold")
    table.add_column("#", style="bold", width=4)
    table.add_column("URI", style="cyan")
    table.add_column("size", justify="right", width=8)
    for i, entry in enumerate(files, 1):
        uri = str(entry.get("uri", ""))
        rel = uri.replace(directory.rstrip("/") + "/", "")
        table.add_row(str(i), rel, str(entry.get("size", "")))
    console.print(table)
    console.print(f"  [bold]{len(files)}[/bold] memory files in total")


def _render_change_lists(result: dict) -> None:
    """Print the adds/updates/deletes file lists produced by compile (without content)."""
    table = Table(title="Changed files", box=box.ROUNDED, show_header=True, header_style="bold")
    table.add_column("Kind", style="bold", width=10)
    table.add_column("URI", style="cyan")
    for kind, style in (("adds", "green"), ("updates", "yellow"), ("deletes", "red")):
        for uri in result.get(kind, []) or []:
            table.add_row(f"[{style}]{kind}[/{style}]", str(uri))
    console.print(table)
    console.print(
        f"  Added [green]{result.get('total_adds', 0)}[/green] / "
        f"Updated [yellow]{result.get('total_updates', 0)}[/yellow] / "
        f"Deleted [red]{result.get('total_deletes', 0)}[/red]"
    )
    errors = result.get("errors") or []
    if errors:
        console.print(f"  [red]errors: {errors}[/red]")


def _entry_uri(entry: dict) -> str:
    return str(entry.get("uri", ""))


async def _verify_rename_case(
    client,
    *,
    case: CompileCase,
    directory: str,
    source_uri: str,
    target_uri: str,
    task: dict,
    after: list[dict],
    event_uri: str,
) -> None:
    """Verify rename semantics from task diff through persisted content and links."""
    result = task.get("result") or {}
    errors = result.get("errors") or []
    if task.get("status") != "completed" or errors:
        raise AssertionError(
            f"rename compile did not complete: status={task.get('status')}, errors={errors}"
        )

    adds = set(result.get("adds") or [])
    deletes = set(result.get("deletes") or [])
    if target_uri not in adds or source_uri not in deletes:
        raise AssertionError(
            "rename diff is not add(new)+delete(old): "
            f"expected add={target_uri}, delete={source_uri}, result={result}"
        )

    after_uris = {_entry_uri(entry) for entry in after}
    if source_uri in after_uris or target_uri not in after_uris:
        raise AssertionError(
            "Directory state after rename is wrong: "
            f"source_exists={source_uri in after_uris}, target_exists={target_uri in after_uris}"
        )

    target_content = await client.read(target_uri)
    normalized_content = target_content.casefold()
    missing_facts = [
        alternatives
        for alternatives in case.required_facts
        if not any(term.casefold() in normalized_content for term in alternatives)
    ]
    if missing_facts:
        raise AssertionError(f"Rename target file lost facts: {missing_facts}\n{target_content}")

    stale_markers = {source_uri, source_uri.removeprefix("vibe://user/")}
    source_rel = source_uri.removeprefix(directory.rstrip("/") + "/")
    stale_markers.add(f"entities/{source_rel}")
    for updated_uri in [target_uri, *(result.get("updates") or [])]:
        updated_content = await client.read_raw(updated_uri)
        found_markers = [marker for marker in stale_markers if marker in updated_content]
        if found_markers:
            raise AssertionError(
                f"Old URI/href remains after link migration: {updated_uri} -> {found_markers}"
            )

    event = MemoryFileUtils.read(await client.read_raw(event_uri), uri=event_uri)
    target = MemoryFileUtils.read(await client.read_raw(target_uri), uri=target_uri)
    migrated_links = [link for link in event.links if link.get("to_uri") == target_uri]
    if event_uri not in (result.get("updates") or []) or not migrated_links:
        raise AssertionError(f"Linked event was not updated to the new entity: {event_uri}")
    if not all(link in target.backlinks for link in migrated_links):
        raise AssertionError(f"New entity is missing the linked event backlink: {target_uri}")
    href = relpath(target_uri, event_uri.rpartition("/")[0])
    if f"]({href})" not in event.content:
        raise AssertionError(f"Linked event body is missing the new URI link: {event_uri}")
    console.print(f"  [bold green]rename verified:[/bold green] {source_uri} → {target_uri}")


async def _seed_rename_case(
    client,
    directory: str,
    source_name: str,
    english_name: str,
) -> tuple[str, str]:
    source_uri = f"{directory}/person/{source_name}.md"
    event_name = f"photography_plan_{english_name}"
    event_uri = f"{directory.rpartition('/')[0]}/events/2023/04/09/{event_name}.md"
    link = StoredLink(
        from_uri=event_uri,
        to_uri=source_uri,
        match_text=source_name,
        description="Teacher of the photography lessons",
    ).model_dump()
    entity = MemoryFile(
        uri=source_uri,
        memory_type="entities",
        extra_fields={"memory_type": "entities", "category": "person", "name": source_name},
        content=(
            f"# {source_name}\nミアの\u5199\u771fの\u5148\u751f\u3002\n\n## \u5c02\u9580\n- \u4eac\u90fdに\u4f4fんでいる\u3002\n"
            "- \u98a8\u666f\u5199\u771fが\u5c02\u9580\u3002\n\n## レッスン\n- \u5341\u6708にミアを\u5d50\u5c71へ\u9023れて\u884cき\u3001\u9577\u6642\u9593\u9732\u5149を\u7df4\u7fd2する\u3002"
        ),
        backlinks=[link],
    )
    summary = f"{source_name}\u5148\u751fは\u5341\u6708にミアを\u5d50\u5c71へ\u9023れて\u884cき\u3001\u9577\u6642\u9593\u9732\u5149を\u7df4\u7fd2する\u3002"
    event = MemoryFile(
        uri=event_uri,
        memory_type="events",
        extra_fields={
            "memory_type": "events",
            "event_name": event_name,
            "goal": "photography lessons",
            "summary": summary,
            "ranges": "0",
        },
        content=f"# Summary\n{summary}\n",
        links=[link],
    )
    # Session extraction may translate names before the rename test starts.
    for memory in (entity, event):
        await client.write(memory.uri, MemoryFileUtils.write(memory), mode="create", wait=True)
    await client.wait_processed()
    return source_uri, event_uri


async def _run_rename_step(
    client,
    args,
    case: CompileCase,
    *,
    directory: str,
    label: str,
    source_uri: str,
    target_uri: str,
    instruction: str,
    event_uri: str,
) -> list[dict]:
    console.rule(f"[bold]Rename {label}: {source_uri} → {target_uri}[/bold]")
    before = await _snapshot_memory_dir(client, directory)
    before_uris = {_entry_uri(entry) for entry in before}
    if source_uri not in before_uris or target_uri in before_uris:
        raise AssertionError(
            f"rename {label} precondition failed: source_exists={source_uri in before_uris}, "
            f"target_exists={target_uri in before_uris}"
        )

    task = await _run_memory_compile(client, directory, instruction)
    result = task.get("result") or {}
    trace_id = result.get("trace_id") or task.get("trace_id") or ""
    if trace_id:
        console.print(f"  [bold cyan]trace_id: {trace_id}[/bold cyan]")
    _render_change_lists(result)

    await client.wait_processed()
    if args.wait > 0:
        await asyncio.sleep(args.wait)
    after = await _snapshot_memory_dir(client, directory)
    await _verify_rename_case(
        client,
        case=case,
        directory=directory,
        source_uri=source_uri,
        target_uri=target_uri,
        task=task,
        after=after,
        event_uri=event_uri,
    )
    return after


async def _run_rename_round_trip(
    client,
    args,
    case: CompileCase,
    *,
    directory: str,
    source_name: str,
    english_name: str,
    initial_uri: str,
    event_uri: str,
) -> None:
    english_uri = f"{directory.rstrip('/')}/person/{english_name}.md"
    japanese_uri = f"{directory.rstrip('/')}/{JAPANESE_PERSON_DIR}/{source_name}.md"

    to_english = case.instruction.format(
        source_name=source_name,
        target_name=english_name,
    )
    await _run_rename_step(
        client,
        args,
        case,
        directory=directory,
        label="initial → English",
        source_uri=initial_uri,
        target_uri=english_uri,
        instruction=to_english,
        event_uri=event_uri,
    )

    to_japanese = (
        f"Rename the person with the English name '{english_name}' back to the Japanese name "
        f"'{source_name}', and change the category directory to the Japanese "
        f"'{JAPANESE_PERSON_DIR}'. Keep the facts that she is a photography teacher, lives in "
        "Kyoto, specializes in landscape photography, and takes Mia to Arashiyama in October to "
        "practice long exposure. Do not create duplicate entities or change other entities."
    )
    await _run_rename_step(
        client,
        args,
        case,
        directory=directory,
        label="English → Japanese",
        source_uri=english_uri,
        target_uri=japanese_uri,
        instruction=to_japanese,
        event_uri=event_uri,
    )

    final = await _run_rename_step(
        client,
        args,
        case,
        directory=directory,
        label="Japanese → English",
        source_uri=japanese_uri,
        target_uri=english_uri,
        instruction=to_english,
        event_uri=event_uri,
    )

    japanese_directory = japanese_uri.rpartition("/")[0]
    try:
        await client.stat(japanese_directory)
    except Exception as exc:
        if getattr(exc, "code", None) != "NOT_FOUND":
            raise
    else:
        raise AssertionError(
            f"Japanese source directory still exists after its last file moved out: {japanese_directory}"
        )

    console.rule(f"[bold]Rename round trip final state — {directory}[/bold]")
    _render_snapshot("After round-trip rename", directory, final)
    console.print(
        Panel(
            f"[bold]case:[/bold] {case.key}\n"
            f"[bold]Initial URI:[/bold] {initial_uri}\n"
            f"[bold]English URI:[/bold] {english_uri}\n"
            f"[bold]Japanese URI:[/bold] {japanese_uri}\n"
            f"[bold]Japanese directory cleanup:[/bold] {japanese_directory} deleted\n"
            "[bold green]All three round-trip steps verified[/bold green]",
            title="Comparison — rename round trip",
            style="magenta",
            width=PANEL_WIDTH,
        )
    )


def _memory_root_seed_files(root: str, user: str, token: str) -> tuple[MemoryFile, MemoryFile, str]:
    name = f"pottery_teacher_lin_cheng_{token}"
    source_uri = f"{root}/entities/person/{name}.md"
    target_uri = f"{root}/entities/person/pottery_teacher_{token}.md"
    topic = f"pottery_class_{token}"
    preference_uri = f"{root}/preferences/{user}/{topic}.md"
    link = StoredLink(
        from_uri=preference_uri,
        to_uri=source_uri,
        match_text=name,
        description="Teacher of the preferred class",
    ).model_dump()
    entity = MemoryFile(
        uri=source_uri,
        memory_type="entities",
        extra_fields={"memory_type": "entities", "category": "person", "name": name},
        content=(
            f"# {name}\nShe is a pottery teacher living in Mashiko.\n\n## Expertise\n"
            "- Teaches celadon wheel throwing.\n\n## Relationship\n- Teaches Mia."
        ),
        backlinks=[link],
    )
    preference = MemoryFile(
        uri=preference_uri,
        memory_type="preferences",
        extra_fields={"memory_type": "preferences", "user": user, "topic": topic},
        content=(
            f"- Likes {name}'s small-group pottery class, with at most six people per class "
            "so the teacher can give individual guidance.\n"
            * 8
            + "- [Course materials](https://example.com/docs)\n"
        ),
        links=[link],
    )
    return entity, preference, target_uri


async def _run_memory_root_case(client, args, case: CompileCase, root: str) -> None:
    console.rule(f"[bold magenta]CASE: {case.key} — {case.description}[/bold magenta]")
    entity, preference, target_uri = _memory_root_seed_files(root, args.user, uuid.uuid4().hex[:8])
    for memory in (entity, preference):
        await client.write(memory.uri, MemoryFileUtils.write(memory), mode="create", wait=True)

    profile_uri = f"{root}/profile.md"
    try:
        await client.stat(profile_uri)
    except Exception as exc:
        if getattr(exc, "code", None) != "NOT_FOUND":
            raise
        profile = MemoryFile(
            uri=profile_uri,
            memory_type="profile",
            extra_fields={"memory_type": "profile"},
            content=f"# {DISPLAY_NAME}\n- Name: {DISPLAY_NAME} (as of 2023-04-09)\n",
        )
        await client.write(profile_uri, MemoryFileUtils.write(profile), mode="create", wait=True)
    await client.wait_processed()
    before_files = await _snapshot_memory_dir(client, root)
    before = {_entry_uri(entry): await client.read_raw(_entry_uri(entry)) for entry in before_files}
    _render_snapshot("Root before compile", root, before_files)
    instruction = case.instruction.format(
        source_name=entity.extra_fields["name"],
        target_name=target_uri.rsplit("/", 1)[-1].removesuffix(".md"),
        topic=preference.extra_fields["topic"],
    )
    console.print(f"  instruction: {instruction}")
    task = await _run_memory_compile(client, root, instruction)
    _render_change_lists(task["result"])
    await client.wait_processed()
    if args.wait > 0:
        await asyncio.sleep(args.wait)
    after_files = await _snapshot_memory_dir(client, root)
    after = {_entry_uri(entry): await client.read_raw(_entry_uri(entry)) for entry in after_files}
    _verify_memory_root_case(
        root=root,
        source_uri=entity.uri,
        target_uri=target_uri,
        preference_uri=preference.uri,
        task=task,
        before=before,
        after=after,
    )
    _render_snapshot("Root after compile", root, after_files)
    console.print(
        Panel(
            f"task_id: {task.get('task_id')}\n"
            f"memory_types: {task['result']['memory_types']}\n"
            f"Entity: {entity.uri} → {target_uri}\nPreference: {preference.uri} trimmed in place\n"
            "Single root compile verified: both types changed, profile in scope, facts and links kept.",
            title="Comparison — memory_root",
            width=PANEL_WIDTH,
        )
    )


def _verify_memory_root_case(
    *,
    root: str,
    source_uri: str,
    target_uri: str,
    preference_uri: str,
    task: dict,
    before: dict[str, str],
    after: dict[str, str],
) -> None:
    result = task.get("result") or {}
    if task.get("status") != "completed" or task.get("error") or result.get("errors"):
        raise AssertionError(f"memory_root compile did not complete: {task}")
    if result.get("to") != root or result.get("memory_type") is not None:
        raise AssertionError(f"Compile did not target the memories root: {result}")
    required_types = {"entities", "preferences", "profile"}
    if not required_types.issubset(set(result.get("memory_types") or [])):
        raise AssertionError(
            f"Root compile did not include the required types: {result.get('memory_types')}"
        )
    for kind, expected in (
        ("adds", {target_uri}),
        ("deletes", {source_uri}),
        ("updates", {preference_uri}),
    ):
        if set(result.get(kind) or []) != expected or result.get(f"total_{kind}") != len(expected):
            raise AssertionError(f"Root {kind} does not match expectations: {result}")
    if (
        source_uri not in before
        or target_uri in before
        or preference_uri not in before
        or f"{root}/profile.md" not in before
    ):
        raise AssertionError(
            "memory_root seed files are incomplete or the rename target already exists"
        )
    if set(after) != (set(before) - {source_uri}) | {target_uri}:
        raise AssertionError(
            "Root file set is wrong; other memories may have been deleted or added"
        )
    for uri, raw in before.items():
        if uri not in {source_uri, preference_uri} and after[uri] != raw:
            raise AssertionError(f"Root compile changed a memory it should not touch: {uri}")

    entity = MemoryFileUtils.read(after[target_uri], uri=target_uri)
    preference = MemoryFileUtils.read(after[preference_uri], uri=preference_uri)
    old_preference = MemoryFileUtils.read(before[preference_uri], uri=preference_uri)
    if entity.memory_type != "entities" or preference.memory_type != "preferences":
        raise AssertionError("Entity or preference memory_type is wrong")
    for alternatives in CASE_MEMORY_ROOT.required_facts:
        if not any(term.casefold() in entity.content.casefold() for term in alternatives):
            raise AssertionError(f"Entity lost a separate fact: {alternatives}")
    for alternatives in (
        ("prefer", "like"),
        ("small-group", "small group", "small class"),
        (
            "≤6",
            "at most six",
            "at most 6",
            "up to six",
            "up to 6",
            "maximum of six",
            "maximum of 6",
            "no more than six",
            "no more than 6",
        ),
        ("individual", "one-on-one", "one by one"),
        ("guidance", "instruction", "coaching"),
    ):
        if not any(term in preference.content.casefold() for term in alternatives):
            raise AssertionError(f"Preference lost a separate fact: {alternatives}")
    if preference.content == old_preference.content or len(preference.content) >= len(
        old_preference.content
    ):
        raise AssertionError(
            "Preference was not actually trimmed; a links metadata change does not count as compaction"
        )
    if entity.extra_fields.get("category") != "person" or entity.extra_fields.get(
        "name"
    ) != target_uri.rsplit("/", 1)[-1].removesuffix(".md"):
        raise AssertionError("Renamed entity identity fields do not match the target URI")
    if any(
        preference.extra_fields.get(field) != old_preference.extra_fields.get(field)
        for field in ("user", "topic")
    ):
        raise AssertionError("Immutable preference fields were changed")
    lines = [line.strip() for line in preference.content.splitlines() if line.strip()]
    if len(lines) != len(set(lines)):
        raise AssertionError("Preference body still has exactly duplicated lines")
    if "](https://example.com/docs)" not in preference.content:
        raise AssertionError("External course materials link was lost")
    expected_link = {**old_preference.links[0], "to_uri": target_uri}
    if expected_link not in preference.links or expected_link not in entity.backlinks:
        raise AssertionError("Entity and preference links/backlinks were not migrated together")
    href = relpath(target_uri, preference_uri.rpartition("/")[0])
    if f"]({href})" not in preference.content:
        raise AssertionError("Preference body is missing the internal link to the new entity")
    old_relative = source_uri.removeprefix(root + "/")
    if any(source_uri in raw or old_relative in raw for raw in after.values()):
        raise AssertionError("Old entity URI/href remains under the root")


# -- Phase 2: trigger memory compile and poll ----------------------------------


async def _run_memory_compile(client, directory: str, instruction: str) -> dict:
    console.print()
    console.print(f"  [yellow]Triggering compile(skill=memory)... to={directory}[/yellow]")
    options = {"instruction": instruction} if instruction else None
    accepted = await client.compile(
        from_uris=[],  # memory mode needs no --from; it compiles --to in place
        to=directory,
        skill="memory",
        options=options,
    )
    console.print(f"  Accepted: {accepted}")
    # client.compile goes through _handle_response, which already took .get("result"),
    # so accepted is usually the result itself; unwrap one more level just in case.
    result = accepted if isinstance(accepted, dict) else {}
    if isinstance(result.get("result"), dict):
        result = result["result"]
    task_id = result.get("task_id") or result.get("resource_id")

    if not task_id:
        raise AssertionError(f"compile returned no task_id: {accepted}")

    console.print(f"  [yellow]Waiting for compile to finish (task_id={task_id})...[/yellow]")
    now = time.time()
    task = None
    while True:
        task = await client.get_task(task_id)
        if not task or task.get("status") in ("completed", "failed", "cancelled"):
            break
        await asyncio.sleep(1)
    elapsed = time.time() - now
    status = task.get("status", "unknown") if task else "not found"
    console.print(f"  [green]Task {status}, took {elapsed:.2f}s[/green]")
    console.print(f"  Task details: {task}")
    if (
        not task
        or status != "completed"
        or task.get("error")
        or (task.get("result") or {}).get("errors")
    ):
        raise AssertionError(f"compile did not complete: {task}")
    if not isinstance(task.get("result"), dict):
        raise AssertionError(f"compile returned no result: {task}")
    return task


# -- Entry point ---------------------------------------------------------------


async def _run_case(client, args, case: CompileCase) -> None:
    """Run one compile case: seed conversations -> snapshot before -> compile -> compare after."""
    directory = _case_directory(args, case)
    if case.key == "memory_root":
        await _run_memory_root_case(client, args, case, directory)
        return
    source_name = None
    target_name = None
    if case.rename_target_prefix:
        source_name, target_name = _unique_rename_names(case)

    console.rule(f"[bold magenta]CASE: {case.key} — {case.description}[/bold magenta]")

    if source_name and target_name:
        console.rule(
            "[bold]Phase 0b: create a Japanese entity and linked event (no language extraction)[/bold]"
        )
        initial_uri, event_uri = await _seed_rename_case(
            client,
            directory,
            source_name,
            target_name,
        )
    else:
        console.rule(f"[bold]Phase 0b: seed conversations case={case.key}[/bold]")
        await _ingest_case_sessions(client, case, wait_seconds=args.wait)

    console.rule(f"[bold]Phase 1: before compile — {directory}[/bold]")
    before = await _snapshot_memory_dir(client, directory)
    _render_snapshot("Before compile", directory, before)
    if source_name and target_name:
        await _run_rename_round_trip(
            client,
            args,
            case,
            directory=directory,
            source_name=source_name,
            english_name=target_name,
            initial_uri=initial_uri,
            event_uri=event_uri,
        )
        return

    console.rule("[bold]Phase 2: run memory compile[/bold]")
    task = await _run_memory_compile(client, directory, case.instruction)

    result = task.get("result") or {}
    trace_id = result.get("trace_id") or task.get("trace_id") or ""
    if trace_id:
        console.print(f"  [bold cyan]trace_id: {trace_id}[/bold cyan]")

    _render_change_lists(result)

    # Wait for vectorization and overview refresh
    await client.wait_processed()
    if args.wait > 0:
        await asyncio.sleep(args.wait)

    console.rule(f"[bold]Phase 3: after compile — {directory}[/bold]")
    after = await _snapshot_memory_dir(client, directory)
    _render_snapshot("After compile", directory, after)

    console.print()
    console.print(
        Panel(
            f"[bold]case:[/bold] {case.key}\n"
            f"[bold]Before:[/bold] {len(before)} files\n"
            f"[bold]After:[/bold] {len(after)} files\n"
            f"[bold]Net change:[/bold] {len(after) - len(before):+d}",
            title=f"Comparison — {case.key}",
            style="magenta",
            width=PANEL_WIDTH,
        )
    )


async def _main_async(args) -> None:
    client = vk.AsyncHTTPClient(
        url=args.url,
        api_key=resolve_api_key(args.api_key),
        account=args.account,
        user=args.user,
        timeout=600,
    )

    # Pick the cases to run: --case all runs every case, otherwise only the named one.
    if args.case == "all":
        selected = list(CASES.values())
    else:
        selected = [CASES[args.case]]
    for case in selected:
        _case_directory(args, case)

    try:
        await client.initialize()
        console.print(f"  [green]Connected[/green] {args.url}")

        if args.ingest:
            console.rule("[bold]Phase 0: ingest the Mia conversation data[/bold]")
            await _run_ingest_async(client, session_id=args.session_id, wait_seconds=args.wait)

        for case in selected:
            await _run_case(client, args, case)

    except Exception as e:
        console.print(Panel(f"[bold red]Error:[/bold red] {e}", style="red", width=PANEL_WIDTH))
        import traceback

        traceback.print_exc()
        raise

    finally:
        await client.close()


def main():
    parser = argparse.ArgumentParser(
        description=f"VibeKing memory-mode compile integration script — {DISPLAY_NAME}"
    )
    parser.add_argument("--url", default=DEFAULT_URL, help=f"Server URL (default: {DEFAULT_URL})")
    parser.add_argument("--api-key", default=DEFAULT_API_KEY, help=API_KEY_HELP)
    parser.add_argument(
        "--account", default=DEFAULT_ACCOUNT, help=f"VibeKing account (default: {DEFAULT_ACCOUNT})"
    )
    parser.add_argument(
        "--user", default=DEFAULT_USER, help=f"VibeKing user (default: {DEFAULT_USER})"
    )
    parser.add_argument(
        "--to",
        default=None,
        help="Memory directory URI to compile directly (overrides the case memory_type).",
    )
    parser.add_argument(
        "--ingest",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Ingest the Mia conversation data before compile (default: yes; use --no-ingest to skip).",
    )
    parser.add_argument(
        "--case",
        choices=["all", *sorted(CASES.keys())],
        default="all",
        help=(
            "Compile integration case (default: all, runs every case in order). "
            "merge=merge two names for one person; split=split two people with the same name; "
            "dedup=trim repeated statements in place; rename=round-trip the directory and file "
            "name between Japanese and English; preferences=organize the preferences type; "
            "memory_root=one task compiles several types and checks files and links."
        ),
    )
    parser.add_argument(
        "--session-id",
        default=DEFAULT_SESSION_ID,
        help=f"Session ID (default: {DEFAULT_SESSION_ID})",
    )
    parser.add_argument(
        "--wait",
        type=float,
        default=5.0,
        help="Extra seconds to wait after each phase (default: 5)",
    )
    args = parser.parse_args()

    console.print(
        Panel(
            f"[bold]VibeKing memory compile — {DISPLAY_NAME}[/bold]\n"
            f"Server: {args.url}  |  case: {args.case}  |  ingest: {args.ingest}",
            style="magenta",
            width=PANEL_WIDTH,
        )
    )

    asyncio.run(_main_async(args))


if __name__ == "__main__":
    main()
