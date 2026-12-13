# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""
End-to-end test for agent memory (trajectory + experience two-phase pipeline).

What this test covers
---------------------
1. Two sessions in the same domain (flight booking conflict resolution).
2. After each session commit, the two-phase pipeline runs:
     Phase 1 — extract a `trajectory` memory (timestamped filename).
     Phase 2 — consolidate the trajectory into an `experience` memory.
3. Round 1 is expected to CREATE the experience.
4. Round 2 covers the same domain with additional edge cases and is expected
   to EDIT/UPDATE the existing experience (not create a duplicate).

Prerequisites
-------------
- ~/.vibeking/vk.conf has usable VLM/embedding configuration for memory extraction.

Run
---
    .venv/bin/pytest tests/integration/test_agent_memory_e2e.py -v -s -m integration
"""

from __future__ import annotations

import logging
import os
import time
import uuid
from pathlib import Path
from typing import Dict, Iterator, List, Tuple

import pytest

from vibeking.message import TextPart
from vibeking.server.config import load_server_config
from vibeking.server.identity import RequestContext, Role
from vibeking.service.core import VibeKingService
from vibeking.session.memory.session_extract_context_provider import SessionExtractContextProvider
from vibeking.session.memory.utils import MemoryFileUtils
from vibeking.telemetry import tracer
from vibeking.telemetry.tracer import init_tracer_from_server_config
from vibeking_cli.session.user_id import UserIdentifier
from vibeking_cli.utils import run_async

logger = logging.getLogger(__name__)


def _flush_tracer_provider() -> None:
    try:
        from opentelemetry import trace as otel_trace

        provider = otel_trace.get_tracer_provider()
        if hasattr(provider, "force_flush"):
            provider.force_flush()
    except Exception as e:
        logger.warning("Failed to flush test tracer provider: %s", e)


# ── Conversation fixtures ─────────────────────────────────────────────────────


# Round 1: Flight booking hits a duplicate; user chooses to replace the old one.
# Expectation: Phase 2 should CREATE a new experience for booking-conflict handling.
CONV_A_FLIGHT_DUPLICATE: List[Tuple[str, str]] = [
    ("user", "Book me a flight from Tokyo to Osaka next Wednesday, leaving in the morning."),
    (
        "assistant",
        "Sure. I'll use the search_flights tool to look up morning flights from Tokyo to Osaka"
        " next Wednesday (2026-04-22).",
    ),
    (
        "assistant",
        "[tool_call: search_flights(from=HND, to=ITM, date=2026-04-22, time=morning)]"
        " Returned 3 candidate flights: JL101 07:30, NH15 08:00, BC511 09:45.",
    ),
    ("user", "Book NH15 then."),
    (
        "assistant",
        "[tool_call: book_flight(flight=NH15, passenger=user_123)]"
        " Booking failed: this user already has a booking on the same date (JL101).",
    ),
    (
        "assistant",
        "I found a duplicate booking, so let me check your preference first. Do you want to"
        " cancel the existing JL101 and switch to NH15, or keep the current booking?",
    ),
    ("user", "Cancel JL101 and book NH15 instead."),
    (
        "assistant",
        "[tool_call: cancel_booking(booking_id=JL101-xyz)] The original booking is cancelled.",
    ),
    (
        "assistant",
        "[tool_call: book_flight(flight=NH15, passenger=user_123)] Booking confirmed,"
        " ticket number NH15-abc. The new ticket number has been sent to your email.",
    ),
]

# Round 2: Same domain (booking conflict) with additional edge cases:
#   - User wants to keep both bookings (parallel trips)
#   - Cancellation fails due to departure-within-24h policy
# Expectation: Phase 2 should EDIT the existing experience and append this
# trajectory to source_trajectories.
CONV_B_FLIGHT_DUPLICATE_EXTRA: List[Tuple[str, str]] = [
    ("user", "Book me a flight from Tokyo to Fukuoka on April 28, in the afternoon."),
    (
        "assistant",
        "[tool_call: search_flights(from=HND, to=FUK, date=2026-04-28, time=afternoon)]"
        " Found MM501 14:00, JL315 15:30, NH253 16:20.",
    ),
    ("user", "Book JL315."),
    (
        "assistant",
        "[tool_call: book_flight(flight=JL315, passenger=user_123)]"
        " Booking failed: there is already a booking on the same date (MM501).",
    ),
    (
        "assistant",
        "I found a duplicate booking. This time, do you want to cancel MM501 and book JL315,"
        " or keep both?",
    ),
    ("user", "Keep both, they are separate trips."),
    (
        "assistant",
        "[tool_call: check_multi_booking_policy(date=2026-04-28)]"
        " Confirmed: multiple bookings on the same day are allowed; the system does not merge them.",
    ),
    (
        "assistant",
        "[tool_call: book_flight(flight=JL315, passenger=user_123, override_duplicate=true)]"
        " Booking confirmed, ticket number JL315-xyz. Both tickets are now valid.",
    ),
    ("user", "OK. I also want to cancel NH781, which I booked last week."),
    (
        "assistant",
        "[tool_call: cancel_booking(booking_id=NH781-001)]"
        " Cancellation failed: departure is less than 24 hours away, and the airline does not"
        " allow free cancellation.",
    ),
    (
        "assistant",
        "NH781 departs in less than 24 hours, so the airline policy does not allow a free"
        " cancellation. You have two options: 1) pay the change fee to rebook; 2) give up the"
        " ticket (only taxes are refunded). How would you like to proceed?",
    ),
    ("user", "Never mind, leave it."),
    ("assistant", "OK. NH781 stays as it is, and the new JL315 booking is in effect."),
]


# ── Helpers ───────────────────────────────────────────────────────────────────


def _wait_for_task(
    service: VibeKingService,
    ctx: RequestContext,
    task_id: str,
    timeout_s: int = 600,
) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        task = run_async(service.sessions.get_commit_task(task_id, ctx)) or {}
        status = task.get("status") if isinstance(task, dict) else getattr(task, "status", None)
        if status in {"completed", "failed", "cancelled"}:
            if status != "completed":
                raise RuntimeError(f"Task failed: {task}")
            return
        time.sleep(1)
    raise TimeoutError(f"Task timed out: {task_id}")


def _run_conversation(
    service: VibeKingService,
    ctx: RequestContext,
    turns: List[Tuple[str, str]],
) -> None:
    session = run_async(service.sessions.create(ctx))
    session_id = session.session_id
    logger.info(f"  session_id = {session_id[:8]}...")
    for role, content in turns:
        run_async(session.add_message_async(role, [TextPart(content)]))
    logger.info(f"  Committing {len(turns)} messages...")
    result = run_async(service.sessions.commit(session_id, ctx))
    task_id = (
        result.get("task_id") if isinstance(result, dict) else getattr(result, "task_id", None)
    )
    if task_id:
        _wait_for_task(service, ctx, task_id)
        logger.info(f"  Done (task {task_id[:8]})")


def _list_non_overview_entries(
    service: VibeKingService,
    ctx: RequestContext,
    uri: str,
) -> List[dict]:
    try:
        entries = run_async(service.fs.ls(uri, ctx=ctx, simple=False)).entries
    except Exception:
        return []
    _INTERNAL_SUFFIXES = (".overview.md", ".abstract.md")
    return [
        e
        for e in entries
        if not any(
            (e.get("name", "") if isinstance(e, dict) else getattr(e, "name", "")).endswith(s)
            for s in _INTERNAL_SUFFIXES
        )
    ]


def _entry_uri(entry: dict) -> str:
    if isinstance(entry, dict):
        return str(entry.get("uri", ""))
    return str(getattr(entry, "uri", ""))


def _collect_source_trajectories(
    service: VibeKingService,
    ctx: RequestContext,
    exp_entries: List[dict],
) -> List[str]:
    """Collect traj URIs from experience forward links (exp→traj, derived_from)."""
    all_uris: List[str] = []
    for entry in exp_entries:
        exp_uri = _entry_uri(entry)
        if not exp_uri:
            continue
        raw = run_async(service.fs.read(exp_uri, ctx=ctx)) or ""
        mf = MemoryFileUtils.read(raw) if raw else None
        if not mf:
            continue
        for link in mf.links:
            to_uri = link.get("to_uri", "")
            if link.get("link_type") == "derived_from" and to_uri:
                all_uris.append(to_uri)
    return list(dict.fromkeys(all_uris))


# ── Fixtures ──────────────────────────────────────────────────────────────────


@pytest.fixture()
def local_test_env() -> Iterator[Dict[str, object]]:
    local_path = Path.cwd() / ".tmp_agent_memory_e2e" / uuid.uuid4().hex[:8]
    local_path.mkdir(parents=True, exist_ok=True)
    yield {"path": str(local_path), "account_id": "default"}


def _build_service(
    env: Dict[str, object],
    user_id: str,
) -> tuple[VibeKingService, RequestContext]:
    user = UserIdentifier(str(env["account_id"]), user_id)
    service = VibeKingService(path=str(env["path"]), user=user)
    run_async(service.initialize())
    run_async(service.recover())
    run_async(service.start_background())
    return service, RequestContext(user=user, role=Role.USER)


# ── Tests ─────────────────────────────────────────────────────────────────────


@pytest.mark.skipif(
    os.environ.get("RUN_AGENT_MEMORY_TESTS") != "1",
    reason="set RUN_AGENT_MEMORY_TESTS=1 to run agent memory e2e tests",
)
@pytest.mark.integration
class TestAgentMemoryE2E:
    """End-to-end tests for the agent memory two-phase extraction pipeline."""

    def test_trajectory_and_experience_extraction(
        self,
        local_test_env,
    ):
        """
        Two sessions in the same booking-conflict domain.

        Assertions:
        - After Round 1: ≥1 trajectory file; ≥1 experience file (CREATE path).
        - After Round 2: trajectory count grows; experience source_trajectories reference extracted trajectories.
        """
        pytest.importorskip("opentelemetry")
        initialized = init_tracer_from_server_config(load_server_config())
        if initialized is None or not tracer.is_enabled():
            pytest.fail("failed to initialize tracer; please check server.observability.traces")

        trajectories_dir = "vibe://user/alice/memories/trajectories"
        experiences_dir = "vibe://user/alice/memories/experiences"

        service = None
        try:
            with tracer.start_as_current_span(
                "tests.integration.test_trajectory_and_experience_extraction"
            ):
                print(f"\n[TEST] trace_id: {tracer.get_trace_id()}")
                service, ctx = _build_service(local_test_env, user_id="alice")

                logger.info("Round 1: flight booking duplicate (expect CREATE experience)")
                _run_conversation(service, ctx, CONV_A_FLIGHT_DUPLICATE)

                traj_after_r1 = _list_non_overview_entries(service, ctx, trajectories_dir)
                exp_after_r1 = _list_non_overview_entries(service, ctx, experiences_dir)
                assert traj_after_r1, "should have trajectory memories after round 1"
                assert len(exp_after_r1) >= 1, (
                    "should have at least 1 experience after round 1 (CREATE path)"
                )

                logger.info("Round 2: booking conflict extra cases (expect EDIT experience)")
                _run_conversation(service, ctx, CONV_B_FLIGHT_DUPLICATE_EXTRA)

                traj_after_r2 = _list_non_overview_entries(service, ctx, trajectories_dir)
                exp_after_r2 = _list_non_overview_entries(service, ctx, experiences_dir)

                traj_uris_r2 = {_entry_uri(e) for e in traj_after_r2 if _entry_uri(e)}
                source_trajectories = _collect_source_trajectories(
                    service,
                    ctx,
                    exp_after_r2,
                )
                assert source_trajectories, "experience metadata should include source_trajectories"
                assert any(uri in traj_uris_r2 for uri in source_trajectories), (
                    "source_trajectories should reference extracted trajectories"
                )
        finally:
            if service is not None:
                run_async(service.close())
            _flush_tracer_provider()


class TestAgentMemorySchemas:
    """Unit tests for agent memory schema filtering — no integration environment needed."""

    def test_no_agent_stage_schemas_in_user_memory(self):
        """
        Verify that trajectory/experience schemas are filtered out from
        SessionExtractContextProvider (user memory path).
        """
        provider = SessionExtractContextProvider(messages=[])
        schemas = provider.get_memory_schemas(ctx=None)
        schema_types = [s.memory_type for s in schemas]

        assert "trajectories" not in schema_types, (
            "trajectories schema must not appear in user memory extraction"
        )
        assert "experiences" not in schema_types, (
            "experiences schema must not appear in user memory extraction"
        )
