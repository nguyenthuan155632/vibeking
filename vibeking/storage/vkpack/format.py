# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Low-level VKPack format helpers.

This module contains only stateless helpers for names, ZIP paths, checksums,
and binary encodings. It does not know about VibeFS writes, vector stores, or
import/export conflict handling.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import struct
from typing import Any, Optional

from vibeking_cli.exceptions import InvalidArgumentError
from vibeking_cli.utils.uri import VibeURI

VKPACK_FORMAT_VERSION = 3
VKPACK_KIND = "vibeking.vkpack"
VKPACK_BUNDLE_KIND = "vibeking.vkpack.bundle"
VKPACK_PART_KIND = "vibeking.vkpack.part"
VKPACK_INTERNAL_DIR = "_vkpack"
VKPACK_FILES_DIR = "files"
VKPACK_MANIFEST_FILENAME = "manifest.json"
VKPACK_MANIFEST_ZIP_LEAF = f"{VKPACK_INTERNAL_DIR}/{VKPACK_MANIFEST_FILENAME}"
VKPACK_INDEX_RECORDS_FILENAME = "index_records.jsonl"
VKPACK_INDEX_RECORDS_PATH = f"{VKPACK_INTERNAL_DIR}/{VKPACK_INDEX_RECORDS_FILENAME}"
VKPACK_DENSE_FILENAME = "dense.f32"
VKPACK_DENSE_PATH = f"{VKPACK_INTERNAL_DIR}/{VKPACK_DENSE_FILENAME}"
VKPACK_ON_CONFLICT_VALUES = frozenset({"fail", "overwrite", "skip"})
VKPACK_VECTOR_MODE_VALUES = frozenset({"auto", "recompute", "require"})
VKPACK_BACKUP_NAME = "vibeking-backup"
VKPACK_BACKUP_TYPE = "backup"
VKPACK_DEFAULT_MAX_SINGLE_FILE_BYTES = 256 * 1024 * 1024
VKPACK_DEFAULT_PART_SIZE_BYTES = 256 * 1024 * 1024
VKPACK_TREE_LEVEL_LIMIT = 3
VKPACK_IO_CHUNK_SIZE = 1024 * 1024

_UNSAFE_PATH_RE = re.compile(r"(^|[\\/])\.\.($|[\\/])")
_DRIVE_RE = re.compile(r"^[A-Za-z]:")
_SHA256_RE = re.compile(r"^[0-9a-fA-F]{64}$")


def strip_uri_trailing_slash(uri: str) -> str:
    normalized = VibeURI(uri.strip()).uri
    return normalized if normalized == "vibe://" else normalized.rstrip("/")


def join_uri(base_uri: str, rel_path: str) -> str:
    return VibeURI(strip_uri_trailing_slash(base_uri)).join(rel_path).uri


def leaf_name(uri_or_path: str) -> str:
    return uri_or_path.rstrip("/").split("/")[-1]


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: str | os.PathLike[str], chunk_size: int = VKPACK_IO_CHUNK_SIZE) -> tuple[int, str]:
    """Stream a file from disk and return ``(byte_size, sha256_hex)``."""
    hasher = hashlib.sha256()
    total = 0
    with open(path, "rb") as f:
        while chunk := f.read(chunk_size):
            total += len(chunk)
            hasher.update(chunk)
    return total, hasher.hexdigest()


def part_filename(part_index: int) -> str:
    if isinstance(part_index, bool) or not isinstance(part_index, int) or part_index < 1:
        raise InvalidArgumentError(
            f"Invalid vkpack part_index: {part_index!r}",
            details={"part_index": part_index},
        )
    return f"part-{part_index:04d}.vkpack"


def normalize_max_part_size(max_part_size: Optional[int]) -> Optional[int]:
    if max_part_size is None:
        return None
    if isinstance(max_part_size, bool) or not isinstance(max_part_size, int) or max_part_size <= 0:
        raise InvalidArgumentError(
            "max_part_size must be a positive integer",
            details={"max_part_size": max_part_size},
        )
    return max_part_size


def is_manifest_zip_path(zip_path: str, base_name: str) -> bool:
    return zip_path == f"{base_name}/{VKPACK_MANIFEST_ZIP_LEAF}"


def is_internal_zip_path(zip_path: str, base_name: str) -> bool:
    return zip_path == f"{base_name}/{VKPACK_INTERNAL_DIR}" or zip_path.startswith(
        f"{base_name}/{VKPACK_INTERNAL_DIR}/"
    )


def is_content_zip_path(zip_path: str, base_name: str) -> bool:
    return zip_path == f"{base_name}/{VKPACK_FILES_DIR}" or zip_path.startswith(
        f"{base_name}/{VKPACK_FILES_DIR}/"
    )


def internal_zip_path(base_name: str, internal_path: str) -> str:
    return f"{base_name}/{internal_path}"


def validate_vkpack_rel_path(rel_path: str, *, allow_root: bool = True) -> None:
    """Validate a user relative path stored under the ZIP files/ namespace."""
    if rel_path == "":
        if allow_root:
            return
        raise InvalidArgumentError("Invalid vkpack relative path", details={"path": rel_path})
    if "\\" in rel_path or rel_path.startswith("/") or _DRIVE_RE.match(rel_path):
        raise InvalidArgumentError("Unsafe vkpack relative path", details={"path": rel_path})
    if _UNSAFE_PATH_RE.search(rel_path):
        raise InvalidArgumentError("Unsafe vkpack relative path", details={"path": rel_path})
    parts = rel_path.split("/")
    if any(part in {"", ".", ".."} for part in parts):
        raise InvalidArgumentError("Unsafe vkpack relative path", details={"path": rel_path})


def validate_vkpack_member_path(zip_path: str, base_name: str) -> str:
    """Validate a zip member path for vkpack imports and reject unsafe entries."""
    if not zip_path:
        raise ValueError("Invalid vkpack entry: empty path")
    if "\\" in zip_path:
        raise ValueError(f"Unsafe vkpack entry path: {zip_path!r}")
    if zip_path.startswith("/"):
        raise ValueError(f"Unsafe vkpack entry path: {zip_path!r}")
    if _DRIVE_RE.match(zip_path):
        raise ValueError(f"Unsafe vkpack entry path: {zip_path!r}")
    if _UNSAFE_PATH_RE.search(zip_path):
        raise ValueError(f"Unsafe vkpack entry path: {zip_path!r}")

    parts = zip_path.split("/")
    if any(part == ".." for part in parts):
        raise ValueError(f"Unsafe vkpack entry path: {zip_path!r}")
    if not parts or parts[0] != base_name:
        raise ValueError(f"Invalid vkpack entry root: {zip_path!r}")

    return zip_path


def ensure_vkpack_extension(path: str) -> str:
    """Ensure path ends with .vkpack extension."""
    if not path.endswith(".vkpack"):
        return path + ".vkpack"
    return path


def ensure_dir_exists(path: str) -> None:
    """Ensure the parent directory of the given path exists."""
    out_dir = os.path.dirname(os.path.abspath(path))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)


def get_vkpack_zip_path(base_name: str, rel_path: str) -> str:
    """Generate ZIP internal path from a Vibe relative path."""
    validate_vkpack_rel_path(rel_path)
    if not rel_path:
        return f"{base_name}/{VKPACK_FILES_DIR}/"
    return f"{base_name}/{VKPACK_FILES_DIR}/{rel_path}"


def get_vibe_rel_path_from_zip(zip_path: str) -> str:
    """Restore Vibe relative path from ZIP path."""
    parts = zip_path.split("/")
    if len(parts) < 2 or parts[1] != VKPACK_FILES_DIR:
        raise ValueError(f"Invalid vkpack content path: {zip_path!r}")
    if len(parts) == 2:
        return ""
    rel_path = "/".join(parts[2:])
    validate_vkpack_rel_path(rel_path)
    return rel_path


def normalize_on_conflict(on_conflict: Optional[str]) -> str:
    if on_conflict is None:
        return "fail"
    if on_conflict not in VKPACK_ON_CONFLICT_VALUES:
        allowed = ", ".join(sorted(VKPACK_ON_CONFLICT_VALUES))
        raise InvalidArgumentError(
            f"Invalid on_conflict value: {on_conflict}. Must be one of: {allowed}"
        )
    return on_conflict


def normalize_vector_mode(vector_mode: Optional[str]) -> str:
    if vector_mode is None:
        return "auto"
    if vector_mode not in VKPACK_VECTOR_MODE_VALUES:
        allowed = ", ".join(sorted(VKPACK_VECTOR_MODE_VALUES))
        raise InvalidArgumentError(
            f"Invalid vector_mode value: {vector_mode}. Must be one of: {allowed}"
        )
    return vector_mode


def normalize_sha256(value: Any, *, field: str, path: str | None = None) -> str:
    if not isinstance(value, str) or not _SHA256_RE.fullmatch(value):
        details = {"field": field}
        if path is not None:
            details["path"] = path
        raise InvalidArgumentError(f"Invalid vkpack manifest {field}", details=details)
    return value.lower()


def manifest_content_sha256(file_entries_by_path: dict[str, dict[str, Any]]) -> str:
    content_entries: list[dict[str, Any]] = []
    for rel_path, entry in sorted(file_entries_by_path.items()):
        size = entry.get("size")
        if not isinstance(size, int) or isinstance(size, bool) or size < 0:
            raise InvalidArgumentError(
                "Invalid vkpack manifest file size",
                details={"path": rel_path, "size": size},
            )
        content_entries.append(
            {
                "path": rel_path,
                "size": size,
                "sha256": normalize_sha256(entry.get("sha256"), field="sha256", path=rel_path),
            }
        )

    payload = json.dumps(
        content_entries,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return sha256_hex(payload)


def jsonl_bytes(records: list[dict[str, Any]]) -> bytes:
    if not records:
        return b""
    lines = [
        json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        for record in records
    ]
    return ("\n".join(lines) + "\n").encode("utf-8")


def dense_values_bytes(values: list[float]) -> bytes:
    if not values:
        return b""
    return struct.pack(f"<{len(values)}f", *values)
