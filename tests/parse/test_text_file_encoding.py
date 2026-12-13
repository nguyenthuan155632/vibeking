import pytest

from vibeking.parse.parsers import upload_utils
from vibeking.parse.parsers.markdown import MarkdownParser
from vibeking.parse.parsers.upload_utils import detect_and_convert_encoding


@pytest.mark.parametrize("encoding", ["shift_jis", "cp932", "euc_jp"])
def test_markdown_file_read_normalizes_legacy_japanese_text(tmp_path, encoding):
    content = (
        "# \u6587\u5b57\u30b3\u30fc\u30c9\u306e\u30c6\u30b9\u30c8\n\n"
        "\u3053\u308c\u306f\u65e5\u672c\u8a9e\u306e\u672c\u6587\u3067\u3059\u3002"
        "\u53e4\u3044\u6587\u5b57\u30b3\u30fc\u30c9\u3067\u3082\u6587\u5b57\u5316\u3051"
        "\u3057\u306a\u3044\u3053\u3068\u3092\u78ba\u8a8d\u3057\u307e\u3059\u3002\n"
    )
    path = tmp_path / f"legacy-japanese-{encoding}.md"
    path.write_bytes(content.encode(encoding))

    assert MarkdownParser()._read_file(path) == content


def test_markdown_file_read_preserves_detector_first_non_cjk_text(tmp_path):
    content = "# Müller straße Zürich Köln Größe\n"
    path = tmp_path / "legacy-german.md"
    path.write_bytes(content.encode("cp1252"))

    assert MarkdownParser()._read_file(path) == content


@pytest.mark.parametrize(
    "content",
    [
        "한국어 \u6f22\u5b57 \u6df7\u7528 문장 입니다\n",
        "\u5927\u97d3\u6c11\u570b 서울\u7279\u5225\u5e02 \u653f\u5e9c\n",
    ],
)
def test_markdown_file_read_preserves_korean_hanja_text(tmp_path, content):
    path = tmp_path / "korean-hanja.md"
    path.write_bytes(content.encode("euc-kr"))

    assert MarkdownParser()._read_file(path) == content


def test_markdown_file_read_strips_utf8_bom(tmp_path):
    content = "# Heading\n\nBody\n"
    path = tmp_path / "utf8-bom.md"
    path.write_bytes(b"\xef\xbb\xbf" + content.encode("utf-8"))

    assert MarkdownParser()._read_file(path) == content


@pytest.mark.parametrize("encoding", ["utf-16", "utf-16-be", "utf-32", "utf-32-be"])
def test_markdown_file_read_normalizes_unicode_bom_text(tmp_path, encoding):
    content = "# Heading\n\nBody\n"
    path = tmp_path / f"unicode-bom-{encoding}.md"
    encoded = content.encode(encoding)
    if encoding == "utf-16-be":
        encoded = b"\xfe\xff" + encoded
    elif encoding == "utf-32-be":
        encoded = b"\x00\x00\xfe\xff" + encoded
    path.write_bytes(encoded)

    assert MarkdownParser()._read_file(path) == content


@pytest.mark.parametrize(
    ("encoding", "content"),
    [
        ("shift_jis", "\u6f22\u5b57\n"),
        ("shift_jis", "# タイトル\n\u672c\u6587です\n"),
        ("euc_jp", "# タイトル\n\u672c\u6587です\n"),
        ("euc-kr", "# 제목\n본문 내용\n"),
        ("cp1252", "Price: €10 – café\n"),
        ("cp1252", "Smart “quotes” and — dash\n"),
        ("cp1252", "œ Œ ž Ž š Š Ÿ ™\n"),
        ("latin-1", "café naïve\n"),
    ],
)
def test_markdown_file_read_normalizes_representative_legacy_encodings(tmp_path, encoding, content):
    path = tmp_path / f"legacy-{encoding}.md"
    path.write_bytes(content.encode(encoding))

    assert MarkdownParser()._read_file(path) == content


def test_text_file_read_preserves_legacy_latin1_fallback_for_unrecognized_bytes(tmp_path):
    raw = bytes([1, 2, 3, 4, 5, 0xFF, 0xFE, 0xFD])
    path = tmp_path / "control-heavy.txt"
    path.write_bytes(raw)

    assert MarkdownParser()._read_file(path) == raw.decode("latin-1")


def test_encoding_detection_handles_empty_text_without_warning(tmp_path, monkeypatch):
    path = tmp_path / "empty.md"
    warnings = []

    monkeypatch.setattr(upload_utils.logger, "warning", lambda message: warnings.append(message))

    assert detect_and_convert_encoding(b"", path) == b""
    assert warnings == []


def test_encoding_detection_preserves_malformed_bom_bytes(tmp_path):
    raw = b"\xff\xfe\x00"
    path = tmp_path / "malformed-utf16.md"

    assert detect_and_convert_encoding(raw, path) == raw
