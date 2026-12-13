# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

from types import SimpleNamespace

import pytest

from vibeking.message import Message
from vibeking.message.part import TextPart
from vibeking.server.identity import RequestContext, Role
from vibeking.session.memory.dataclass import MemoryFile, MemoryTypeSchema, ResolvedOperation
from vibeking.session.memory.memory_isolation_handler import MemoryIsolationHandler
from vibeking.session.memory.memory_updater import ExtractContext, MessageRange
from vibeking.session.memory.session_extract_context_provider import (
    SessionExtractContextProvider,
)
from vibeking.session.memory.utils import MemoryFileUtils
from vibeking_cli.session.user_id import UserIdentifier


def _message(*, created_at: str, role: str = "user", text: str = "hello") -> Message:
    return Message(
        id=f"msg-{role}",
        role=role,
        parts=[TextPart(text=text)],
        created_at=created_at,
    )


@pytest.fixture
def stub_provider_config(monkeypatch):
    config = SimpleNamespace(
        output_language_override=None,
        memory=SimpleNamespace(eager_prefetch=False, prefetch_search_topn=5, link_enabled=True),
        language_fallback="en",
    )
    monkeypatch.setattr(
        "vibeking.session.memory.session_extract_context_provider.get_vibeking_config",
        lambda: config,
    )


def test_conversation_message_accepts_z_suffix_timestamps(stub_provider_config):
    provider = SessionExtractContextProvider(
        messages=[
            _message(created_at="2026-04-17T01:26:14.481Z", text="first"),
            _message(
                created_at="2026-04-17T02:31:09.000Z",
                role="assistant",
                text="second",
            ),
        ]
    )

    message = provider._build_conversation_message()

    assert "Session Time:** 2026-04-17 01:26 - 2026-04-17 02:31" in message["content"]
    assert "(Friday)" in message["content"]


def test_message_range_accepts_extended_fractional_seconds():
    msg_range = MessageRange(
        [
            [
                _message(created_at="2026-04-17T09:10:11.1234567+08:00"),
                _message(
                    created_at="2026-04-17T09:12:13.7654321+08:00",
                    role="assistant",
                ),
            ]
        ]
    )

    assert msg_range._first_message_time() == "2026-04-17"
    assert msg_range._first_message_time_with_weekday() == "2026-04-17 (Friday)"


def test_extraction_context_chunks_long_text_and_preserves_decimal_numbers(stub_provider_config):
    text = (
        "\u6708\u66dc\u65e5 "
        + "\u8981\u4ef6の\u6253ち\u5408わせ\u3002" * 20
        + "コンテキスト\u4f7f\u7528\u91cf out\uff1a21.9K\u3001in\uff1a110.2k\u3001キャッシュ\u8aadみ\u53d6り501.0k\u3001まずは\u7c21\u5358に\u8a18\u9332する\u3002 "
        + "\u706b\u66dc\u65e5 \u65b0\u5165\u793e\u54e1\u4e09\u4ebaの\u9762\u63a5\uff1a\u5c71\u7530はエージェントアルゴリズム\u3001\u7530\u4e2dは\u5206\u6563バックエンド\u8a2d\u8a08\u3001"
        + "\u4f50\u85e4はエージェント\u8a2d\u8a08のフルスタックが\u5f37みで\u3001CPUサーバーの\u4f4eレベル\u8abf\u6574の\u7d4c\u9a13が\u8db3りない "
        + "\u6c34\u66dc\u65e5 query-builderの\u51fa\u529bをそのまま\u5224\u5b9aするとエラーになるが\u3001\u539f\u56e0は\u4e0d\u660e\u3002"
    )
    extract_context = ExtractContext(
        [
            Message(
                id="msg-long",
                role="user",
                parts=[TextPart(text=text)],
                created_at="2026-06-01T08:56:37.382Z",
            )
        ]
    )

    extraction_messages = extract_context.messages
    merged = "".join(message.content for message in extraction_messages)

    assert len(extraction_messages) > 1
    assert merged == text
    assert all(message.id.startswith("msg-long#chunk_") for message in extraction_messages)
    assert "21.9K" in merged
    assert "110.2k" in merged
    assert "501.0k" in merged
    assert not any(message.content.startswith(("9K", "2k")) for message in extraction_messages)


def test_peer_id_routes_peer_memory_for_all_role_selected_types(stub_provider_config):
    messages = [
        Message(
            id="msg-peer",
            role="user",
            parts=[TextPart(text="I am Alice. Please contact me by email for invoices.")],
            peer_id="web-visitor-alice",
        )
    ]
    extract_context = ExtractContext(messages)
    ctx = RequestContext(
        user=UserIdentifier("acct", "support_bot"),
        role=Role.USER,
    )
    handler = MemoryIsolationHandler(
        ctx,
        extract_context,
        allowed_peer_ids={"web-visitor-alice"},
    )
    role_scope = handler.get_read_scope()
    fields = {"ranges": "0"}
    handler.fill_identity_fields(fields, role_scope)

    profile_schema = MemoryTypeSchema(
        memory_type="profile",
        directory="vibe://user/{{ user_space }}/memories",
        filename_template="profile.md",
        fields=[],
    )
    profile_uris = handler.calculate_memory_uris(
        profile_schema,
        ResolvedOperation(memory_fields=fields, memory_type="profile", uris=[]),
        extract_context,
    )
    assert profile_uris == ["vibe://user/support_bot/peers/web-visitor-alice/memories/profile.md"]

    tool_schema = MemoryTypeSchema(
        memory_type="tools",
        directory="vibe://user/{{ user_space }}/memories/tools",
        filename_template="{{ tool_name }}.md",
        fields=[],
    )
    tool_fields = dict(fields, tool_name="email")
    tool_uris = handler.calculate_memory_uris(
        tool_schema,
        ResolvedOperation(memory_fields=tool_fields, memory_type="tools", uris=[]),
        extract_context,
    )
    assert tool_uris == ["vibe://user/support_bot/peers/web-visitor-alice/memories/tools/email.md"]


def test_peer_id_range_does_not_route_without_allowed_peer_ids(stub_provider_config):
    messages = [
        Message(
            id="msg-peer",
            role="user",
            parts=[TextPart(text="I am Alice. Please contact me by email for invoices.")],
            peer_id="web-visitor-alice",
        )
    ]
    extract_context = ExtractContext(messages)
    ctx = RequestContext(
        user=UserIdentifier("acct", "support_bot"),
        role=Role.USER,
    )
    handler = MemoryIsolationHandler(ctx, extract_context)
    role_scope = handler.get_read_scope()
    fields = {"ranges": "0"}
    handler.fill_identity_fields(fields, role_scope)

    profile_schema = MemoryTypeSchema(
        memory_type="profile",
        directory="vibe://user/{{ user_space }}/memories",
        filename_template="profile.md",
        fields=[],
    )
    profile_uris = handler.calculate_memory_uris(
        profile_schema,
        ResolvedOperation(memory_fields=fields, memory_type="profile", uris=[]),
        extract_context,
    )

    assert profile_uris == []


def test_deserialize_full_parses_memory_metadata_timestamps_with_z_suffix():
    mf = MemoryFile(
        content="memory body",
        extra_fields={
            "created_at": "2026-04-17T01:26:14.481Z",
            "updated_at": "2026-04-17T09:10:11.1234567+08:00",
        },
    )
    full_content = MemoryFileUtils.write(mf)

    result = MemoryFileUtils.read(full_content)

    assert result.content == "memory body"
    assert result.extra_fields is not None
    assert result.extra_fields["created_at"].isoformat() == "2026-04-17T01:26:14.481000+00:00"
    assert result.extra_fields["updated_at"].isoformat() == "2026-04-17T09:10:11.123456+08:00"
