# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

import pytest

from vibeking.session.memory.dataclass import MemoryFile
from vibeking.session.memory.utils.resource_refs import (
    contains_resource_uri,
    content_references_resource,
    extract_resource_uris,
    sync_memory_resource_refs,
    unlink_resource_references_from_memory,
)


@pytest.mark.parametrize(
    ("name", "encoded"),
    [("a#one.md", "a%23one.md"), ("a%23one.md", "a%2523one.md")],
)
@pytest.mark.parametrize("bare", [False, True])
def test_resource_refs_preserve_literal_filenames(name, encoded, bare):
    root = "vibe://resources/source/"
    uri = root + name
    content = f"Source {uri}" if bare else f"[Source]({root}{encoded}#intro)"
    mf = MemoryFile(content=content, extra_fields={})

    assert extract_resource_uris(content) == [uri]
    assert sync_memory_resource_refs(mf, source="compile")
    assert mf.extra_fields["resource_refs"][0]["resource_uri"] == uri
    assert f"]({root}{encoded}" in mf.content
    assert not sync_memory_resource_refs(mf, source="compile")
    assert extract_resource_uris(mf.content) == [uri]
    assert content_references_resource(mf.content, uri)
    for other in {"a#one.md", "a%23one.md", "a#two.md", "a"} - {name}:
        assert not content_references_resource(mf.content, root + other)
        assert not unlink_resource_references_from_memory(mf, root + other)
    assert unlink_resource_references_from_memory(mf, uri)
    assert mf.content == "Source"
    assert "resource_refs" not in mf.extra_fields


def test_extract_resource_uris_stops_at_common_sentence_delimiters():
    cases = [
        (
            "みた vibe://resources/images/foo.jpeg\uff0cよかった",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\u3002ほかもみた",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\uff1bそれからメモした",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\uff01すごくいい",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\uff1fすごくいい",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\u3001ほかにも",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\uff09それからメモした",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "みた vibe://resources/images/foo.jpeg\uff08いちじアップロード\uff09",
            "vibe://resources/images/foo.jpeg",
        ),
        (
            "read vibe://resources/images/foo.jpeg, then commented",
            "vibe://resources/images/foo.jpeg",
        ),
    ]

    for content, expected in cases:
        assert extract_resource_uris(content) == [expected]


def test_extract_resource_uris_does_not_match_resource_prefix_words():
    cases = [
        "vibe://resources2/images/foo",
        "vibe://resources-old/images/foo",
        "vibe://user/alice/resources2/images/foo",
        "vibe://user/alice/resources-old/images/foo",
        "vibe://user/alice/peers/bob/resources2/images/foo",
        "vibe://user/alice/peers/bob/resources-old/images/foo",
    ]

    for content in cases:
        assert not contains_resource_uri(content)
        assert extract_resource_uris(content) == []


def test_sync_memory_resource_refs_keeps_bare_uri_clean_before_full_width_punctuation():
    resource_uri = "vibe://resources/images/2026/06/12/yueqian_jpeg"
    mf = MemoryFile(
        content=(
            f"きのうのよるみた {resource_uri}\uff0cこのがぞうはリョーマのしゃしんです\u3002"
            "リョーマのしゃしんのときは\uff0cこのリソースをさんしょうしてください\u3002"
        ),
        extra_fields={},
    )

    changed = sync_memory_resource_refs(mf, source="session.commit")

    assert changed is True
    assert f"]({resource_uri})\uff0cこのがぞうはリョーマのしゃしんです\u3002" in mf.content
    refs = mf.extra_fields["resource_refs"]
    assert refs == [
        {
            "resource_uri": resource_uri,
            "source": "session.commit",
            "created_at": refs[0]["created_at"],
            "match_text": "きのうのよるみた",
        }
    ]


@pytest.mark.parametrize(
    ("content", "expected"),
    [
        (
            "## Notes\n- saved at vibe://resources/a\n- other",
            "## Notes\n- [saved at](vibe://resources/a)\n- other",
        ),
        ("# Title vibe://resources/a", "# [Title](vibe://resources/a)"),
        (
            "> quote vibe://resources/a",
            "> [quote](vibe://resources/a)",
        ),
        (
            "| col | vibe://resources/a |",
            "| col | vibe://resources/a |",
        ),
        (
            "| A \\| B vibe://resources/a |",
            "| [A \\| B](vibe://resources/a) |",
        ),
        (
            "fallback A | use B vibe://resources/a",
            "[fallback A | use B](vibe://resources/a)",
        ),
        (
            "- handoff vibe://resources/a\uff08temp_upload チャネル\uff09",
            "- [handoff](vibe://resources/a)\uff08temp_upload チャネル\uff09",
        ),
        (
            "> 2. [x] handoff vibe://resources/a",
            "> 2. [x] [handoff](vibe://resources/a)",
        ),
        (
            "#5 release vibe://resources/a",
            "[#5 release](vibe://resources/a)",
        ),
        (
            "-42 release vibe://resources/a",
            "[-42 release](vibe://resources/a)",
        ),
        (
            "1. vibe://resources/a",
            "1. vibe://resources/a",
        ),
        (
            "- [ ] vibe://resources/a",
            "- [ ] vibe://resources/a",
        ),
    ],
)
def test_sync_memory_resource_refs_preserves_markdown_line_structure(content, expected):
    mf = MemoryFile(content=content, extra_fields={})

    assert sync_memory_resource_refs(mf, source="session.commit")
    assert mf.content == expected
    assert mf.extra_fields["resource_refs"][0]["resource_uri"] == "vibe://resources/a"


def test_unlink_resource_references_preserves_visible_markdown_text():
    resource_uri = "vibe://resources/images/2026/06/12/yueqian_jpeg"
    child_uri = f"{resource_uri}/child.jpeg"
    mf = MemoryFile(
        content=(
            f"ユーザーは[リョーマのしゃしん]({resource_uri})をほぞんした\u3002\n"
            f"ユーザーは[サブがぞう]({child_uri})もほぞんした\u3002"
        ),
        extra_fields={
            "resource_refs": [
                {"resource_uri": resource_uri, "source": "content.write"},
                {"resource_uri": child_uri, "source": "content.write"},
            ]
        },
    )

    changed = unlink_resource_references_from_memory(mf, resource_uri, recursive=False)

    assert changed is True
    assert mf.content == (
        "ユーザーはリョーマのしゃしんをほぞんした\u3002\n"
        f"ユーザーは[サブがぞう]({child_uri})もほぞんした\u3002"
    )
    assert mf.extra_fields["resource_refs"] == [
        {"resource_uri": child_uri, "source": "content.write"}
    ]


def test_unlink_resource_references_removes_bare_uri_but_keeps_sentence():
    resource_uri = "vibe://resources/images/2026/06/12/yueqian_jpeg"
    mf = MemoryFile(
        content=f"ユーザーはリョーマのしゃしんをほぞんした {resource_uri}\u3002",
        extra_fields={"resource_refs": [{"resource_uri": resource_uri}]},
    )

    changed = unlink_resource_references_from_memory(mf, resource_uri)

    assert changed is True
    assert mf.content == "ユーザーはリョーマのしゃしんをほぞんした\u3002"
    assert "resource_refs" not in mf.extra_fields
