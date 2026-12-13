#!/usr/bin/env python3
"""
VibeKing memory demo script for the user Mia (daily life notes).
"""

import argparse
import asyncio
import time
from datetime import datetime

from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.table import Table

import vibeking as vk

try:
    from vibeking_live_auth import API_KEY_HELP, resolve_api_key
except ModuleNotFoundError:  # pytest/package import path
    from tests.integration.vibeking_live_auth import API_KEY_HELP, resolve_api_key

# ── Constants ───────────────────────────────────────────────────────────────

DISPLAY_NAME = "Mia"
DEFAULT_URL = "http://localhost:1999"
PANEL_WIDTH = 78
DEFAULT_API_KEY = None
DEFAULT_ACCOUNT = "default"
DEFAULT_USER = "mia"
DEFAULT_SESSION_ID = "mia-demo"
ASSISTANT_PEER_ID = "mia-demo-assistant"


console = Console()

# ── Conversation data (10 simulated user + assistant turns) ────────────────
# User messages come from the original demo; assistant replies are simulated
# to fill the session context.

CONVERSATION = [
    {
        "user": "Hi! I'm Mia. I graduated recently and now work in operations at an internet company. I'd like a little assistant to help me record my daily life: what happens each day, my thoughts, and things I want to do. Can you help?",
        "assistant": "Hi Mia! Of course, I'd be happy to be your daily-life assistant. Chat with me any time and I'll help you remember the important things.",
    },
    {
        "user": "I'm in a pretty good mood today! On the train this morning I saw a super cute kitten. Its owner had it on the train with only its little head poking out. So adorable! Also, at today's team meeting we heard there's a big summer sale next month, and I'm writing the campaign copy. I'm a bit nervous because it's the first big project I'm leading on my own.",
        "assistant": "Seeing a cute cat is so soothing! The summer sale is a great chance to grow. It's normal to be nervous the first time you lead something, and it means your manager trusts you. Try drafting a copy outline first and take it step by step.",
    },
    {
        "user": "Speaking of food, my coworker Lily and I had ramen at the shop downstairs for lunch. Delicious! I like extra vinegar and sesame paste, and I can't handle much spice. But I'm on a diet, so I try not to eat too many carbs. Any tasty but light suggestions?",
        "assistant": "Extra vinegar and sesame paste is a classic combination. While dieting you could try a light salad, or order ramen with more vegetables and tofu and fewer noodles.",
    },
    {
        "user": "Oh, I got a gym membership right next to my apartment. I went once last week, ran for 30 minutes and did some yoga. The next day my legs were so sore I could barely walk downstairs. The trainer wants me to go three times a week, but I'm afraid I won't keep it up...",
        "assistant": "Sore muscles are normal when you start exercising. You don't need to jump to three times a week; start with twice a week, alternate running and yoga, and build up gradually.",
    },
    {
        "user": "Any ideas for this weekend? I want to go out with my boyfriend. We thought about seeing the cherry blossoms, but the season is almost over. Maybe a movie? Anything good out lately? Or we could try a new place; I know a cafe that looks nice.",
        "assistant": "If the blossoms are almost gone, go soon for the last chance. You could also try that cafe first and catch a movie in the afternoon for an easy date day.",
    },
    {
        "user": "By the way, I love watching dramas, especially sweet romances. I'm watching 'The Way Home' right now and it's so sweet! I also like drawing; I'm not great, but it's relaxing. Sometimes I read too. Right now I'm reading 'The Courage to Be Disliked', which is pretty inspiring.",
        "assistant": "Sweet dramas are a great way to unwind. Drawing is also a good way to relax, no matter how it turns out. 'The Courage to Be Disliked' is a great book; its idea of separating tasks is really useful.",
    },
    {
        "user": "Oh no, I almost forgot to tell you! I'm allergic to mango and break out in a rash. Last time a coworker gave me a mango cake, I didn't know, took one bite and ended up in the hospital. Luckily it wasn't serious. Also, I have to drink a glass of warm milk before bed every night or I can't sleep.",
        "assistant": "You need to be careful with a mango allergy. I'll remember it and avoid mango when I suggest food. Warm milk before bed is a good habit that helps you sleep.",
    },
    {
        "user": "Lately I've had my eye on an instant camera, the Fujifilm mini 12 in pink. It looks so cute! But it's a bit pricey, over 100 dollars, so I'm still deciding. I also want a projector so I can watch movies at home on weekends.",
        "assistant": "The pink Fujifilm mini 12 really is pretty and great for capturing everyday moments. It's not that expensive; you could wait for a sale. A projector is practical too and makes movie nights at home feel special.",
    },
    {
        "user": "Speaking of coworkers, Lily is so nice. She said she'd help me brainstorm copy ideas for the summer sale. Also, my best friend is getting married next week! She's the first in our dorm to get married and I'm so happy for her. I'm still thinking about a gift. I'll definitely give cash, but I want to add something special.",
        "assistant": "Lily sounds like a great partner. For your friend's wedding, besides cash you could give a custom photo album with pictures from your college days. That would be really meaningful.",
    },
    {
        "user": "OK, thanks for listening to all of this! From now on, keep our chats relaxed, like friends. If I'm upset, cheer me up; if I'm happy, be happy with me. And recommend lots of good food and fun things. Thanks!",
        "assistant": "No problem, Mia! We'll chat like friends, and I'll remember your likes and habits. Come talk to me whenever you're happy or upset.",
    },
]

# ── Verification queries ──────────────────────────────────────────────────

VERIFY_QUERIES = [
    {
        "query": "Mia's work",
        "expected_keywords": ["summer sale", "copy", "operations", "Lily"],
    },
    {
        "query": "Mia's food preferences and things to watch out for",
        "expected_keywords": ["mango", "ramen", "diet"],
    },
    {
        "query": "Mia's hobbies",
        "expected_keywords": ["drama", "drawing", "reading"],
    },
    {
        "query": "What Mia wants to buy",
        "expected_keywords": ["instant camera", "projector"],
    },
    {
        "query": "Mia's exercise plan",
        "expected_keywords": ["gym", "yoga", "running"],
    },
]


# ── Phase 1: write the conversation and commit ─────────────────────────────


async def _run_ingest_async(client, session_id: str, wait_seconds: float):
    console.print()
    console.rule(
        f"[bold]Phase 1: write conversation — {DISPLAY_NAME} ({len(CONVERSATION)} turns)[/bold]"
    )

    # Get the session; the server creates it from session_id if it does not exist
    session = await client.create_session()
    session_id = session.get("session_id")
    print(f"session_id={session_id}")
    console.print(f"  Session: [bold cyan]{session_id}[/bold cyan]")
    console.print()

    # Use a fixed session time for the test (April 2, 2023)
    session_time = datetime(2023, 4, 2, 9, 36)
    session_time_str = session_time.isoformat()

    # Add messages turn by turn
    total = len(CONVERSATION)
    for i, turn in enumerate(CONVERSATION, 1):
        console.print(f"  [dim][{i}/{total}][/dim] adding user + assistant messages...")
        await client.add_message(
            session_id,
            role="user",
            parts=[{"type": "text", "text": turn["user"]}],
            options={"created_at": session_time_str},
        )
        await client.add_message(
            session_id,
            role="assistant",
            parts=[{"type": "text", "text": turn["assistant"]}],
            options={"created_at": session_time_str},
            peer_id=ASSISTANT_PEER_ID,
        )

    console.print()
    console.print(f"  Added [bold]{total * 2}[/bold] messages")

    # Commit the session to trigger memory extraction
    console.print()
    console.print("  [yellow]Committing session (triggers memory extraction)...[/yellow]")
    commit_result = await client.commit_session(session_id)
    task_id = commit_result.get("task_id")
    trace_id = commit_result.get("trace_id")
    console.print(f"  [bold cyan]trace_id: {trace_id}[/bold cyan]")
    console.print(f"  Commit result: {commit_result}")

    # Poll the background task until it finishes
    if task_id:
        now = time.time()
        console.print(f"  [yellow]Waiting for memory extraction (task_id={task_id})...[/yellow]")
        while True:
            task = await client.get_task(task_id)
            if not task or task.get("status") in ("completed", "failed"):
                break
            await asyncio.sleep(1)
        elapsed = time.time() - now
        status = task.get("status", "unknown") if task else "not found"
        console.print(f"  [green]Task {status} in {elapsed:.2f}s[/green]")
        console.print(f"  Task details: {task}")

    # Wait for the vectorization queue to drain
    console.print("  [yellow]Waiting for vectorization...[/yellow]")
    await client.wait_processed()

    if wait_seconds > 0:
        console.print(f"  [dim]Waiting an extra {wait_seconds:.0f}s...[/dim]")
        await asyncio.sleep(wait_seconds)

    session_info = await client.get_session(session_id)
    console.print(f"  Session details: {session_info}")

    return session_id


# ── Phase 2: verify memory recall ─────────────────────────────────────────


async def _run_verify_async(client):
    console.print()
    console.rule(
        f"[bold]Phase 2: verify memory recall — {DISPLAY_NAME} ({len(VERIFY_QUERIES)} queries)[/bold]"
    )

    results_table = Table(
        title=f"Memory recall check — {DISPLAY_NAME}",
        box=box.ROUNDED,
        show_header=True,
        header_style="bold",
    )
    results_table.add_column("#", style="bold", width=4)
    results_table.add_column("Query", style="cyan", max_width=30)
    results_table.add_column("Recalled", justify="center", width=8)
    results_table.add_column("Matched keywords", style="green")

    total = len(VERIFY_QUERIES)
    for i, item in enumerate(VERIFY_QUERIES, 1):
        query = item["query"]
        expected = item["expected_keywords"]

        console.print(f"\n  [dim][{i}/{total}][/dim] search: [cyan]{query}[/cyan]")
        console.print(f"  [dim]expected keywords: {', '.join(expected)}[/dim]")

        try:
            results = await client.find(query, limit=5)

            # Collect all recalled content
            recall_texts = []
            count = 0
            memories = results.get("memories") if isinstance(results, dict) else None
            if memories:
                for m in memories:
                    text = m.get("content") or m.get("text") or str(m)
                    print(f"  [DEBUG] memory text: {repr(text)}")
                    recall_texts.append(text)
                    uri = m.get("uri", "")
                    score = m.get("score", 0) or 0
                    console.print(f"    [green]Memory:[/green] {uri} (score: {score:.4f})")
                    console.print(
                        f"    [dim]{text[:120]}...[/dim]"
                        if len(text) > 120
                        else f"    [dim]{text}[/dim]"
                    )
                count += len(memories)

            resources = results.get("resources") if isinstance(results, dict) else None
            if resources:
                for r in resources:
                    text = r.get("content") or r.get("text") or str(r)
                    print(f"  [DEBUG] resource text: {repr(text)}")
                    recall_texts.append(text)
                    console.print(
                        f"    [blue]Resource:[/blue] {r.get('uri', '')} "
                        f"(score: {(r.get('score', 0) or 0):.4f})"
                    )
                count += len(resources)

            skills = results.get("skills") if isinstance(results, dict) else None
            if skills:
                count += len(skills)

            # Check keyword hits
            all_text = " ".join(recall_texts)
            hits = [kw for kw in expected if kw in all_text]
            hit_str = ", ".join(hits) if hits else "[dim]none[/dim]"

            results_table.add_row(str(i), query, str(count), hit_str)

        except Exception as e:
            console.print(f"    [red]ERROR: {e}[/red]")
            results_table.add_row(str(i), query, "[red]ERR[/red]", str(e)[:40])

    console.print()
    console.print(results_table)


# ── Entry point ───────────────────────────────────────────────────────────


def main():
    parser = argparse.ArgumentParser(description=f"VibeKing memory demo — {DISPLAY_NAME}")
    parser.add_argument("--url", default=DEFAULT_URL, help=f"Server URL (default: {DEFAULT_URL})")
    parser.add_argument("--api-key", default=DEFAULT_API_KEY, help=API_KEY_HELP)
    parser.add_argument(
        "--account", default=DEFAULT_ACCOUNT, help=f"VibeKing account (default: {DEFAULT_ACCOUNT})"
    )
    parser.add_argument(
        "--user", default=DEFAULT_USER, help=f"VibeKing user (default: {DEFAULT_USER})"
    )
    parser.add_argument(
        "--phase",
        choices=["all", "ingest", "verify"],
        default="all",
        help="all=everything, ingest=write only, verify=verify only (default: all)",
    )
    parser.add_argument(
        "--session-id",
        default=DEFAULT_SESSION_ID,
        help=f"Session ID (default: {DEFAULT_SESSION_ID})",
    )
    parser.add_argument(
        "--wait", type=float, default=5.0, help="Extra seconds to wait after commit (default: 5)"
    )
    args = parser.parse_args()

    console.print(
        Panel(
            f"[bold]VibeKing memory demo — {DISPLAY_NAME}[/bold]\n"
            f"Server: {args.url}  |  Phase: {args.phase}",
            style="magenta",
            width=PANEL_WIDTH,
        )
    )

    asyncio.run(_main_async(args))


async def _main_async(args):
    client = vk.AsyncHTTPClient(
        url=args.url,
        api_key=resolve_api_key(args.api_key),
        account=args.account,
        user=args.user,
        timeout=180,
    )

    try:
        await client.initialize()
        console.print(f"  [green]Connected[/green] {args.url}")

        if args.phase in ("all", "ingest"):
            await _run_ingest_async(client, session_id=args.session_id, wait_seconds=args.wait)

        if args.phase in ("all", "verify"):
            await _run_verify_async(client)

        console.print(
            Panel(
                "[bold green]Demo complete[/bold green]",
                style="green",
                width=PANEL_WIDTH,
            )
        )

    except Exception as e:
        console.print(Panel(f"[bold red]Error:[/bold red] {e}", style="red", width=PANEL_WIDTH))
        import traceback

        traceback.print_exc()

    finally:
        await client.close()


if __name__ == "__main__":
    main()
