# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Owner-scoped GLOBAL and frozen data policies with shared TTL and FIFO caching."""

from __future__ import annotations

import logging
import threading
from collections import OrderedDict
from dataclasses import dataclass
from time import monotonic
from typing import TYPE_CHECKING, Any, Optional

from vibeking.core.global_policy import (
    GlobalAccessPolicy,
    global_policy_from_source,
)
from vibeking.core.namespace import owner_fields_for_uri, relative_uri_path, uri_parts
from vibeking.server.error_mapping import is_not_found_error
from vibeking.server.identity import RequestContext, Role
from vibeking.storage.pathlock_transfer import PathLockGuard
from vibeking.system_assets import SYSTEM_ASSETS_DIR
from vibeking_cli.exceptions import NotFoundError
from vibeking_cli.session.user_id import UserIdentifier

if TYPE_CHECKING:
    from vibeking.storage.vibe_fs import VibeFS

LOGGER = logging.getLogger(__name__)

POLICY_CACHE_TTL_SECONDS = 600
POLICY_CACHE_MAX_ENTRIES = 10_000
_POLICY_FILENAME = "GLOBAL_POLICY.md"
_POLICY_URI = f"vibe://user/{{owner_user_id}}/{_POLICY_FILENAME}"


def is_user_global_policy_uri(uri: str) -> bool:
    """Identify the policy file that the GLOBAL access evaluator reads directly."""
    parts = uri_parts(uri)
    return len(parts) == 3 and parts[0] == "user" and parts[2] == _POLICY_FILENAME


async def ensure_global_policy_file(
    vibe_fs: "VibeFS", ctx: RequestContext, *, lease_ref: Any = None
) -> None:
    """Seed a user's GLOBAL policy from the packaged template, preserving existing content."""
    uri = _POLICY_URI.format(owner_user_id=ctx.user.user_id)
    try:
        await vibe_fs.read_file(uri, ctx=ctx)
    except (FileNotFoundError, NotFoundError):
        pass
    else:
        return

    if lease_ref is None:
        guard = PathLockGuard(vibe_fs._async_agfs)
        try:
            path = vibe_fs._uri_to_path(uri, ctx=ctx)
            lease = await guard.acquire(
                lambda: vibe_fs._async_agfs.pathlock_acquire_exact(path, timeout_secs=10.0)
            )
            await ensure_global_policy_file(vibe_fs, ctx, lease_ref=lease)
        finally:
            await guard.close()
        return

    content = (SYSTEM_ASSETS_DIR / "user" / "GLOBAL_POLICY.md").read_text(encoding="utf-8")
    await vibe_fs.write_file(uri, content, ctx=ctx, lease_ref=lease_ref)


@dataclass(frozen=True)
class _CacheEntry:
    policy: GlobalAccessPolicy
    loaded_at: float


class UserDataPolicyService:
    """Load each policy kind lazily for the data owner, using one cache budget.

    GLOBAL parsing and frozen metadata are independent. Failed frozen reads
    propagate; unreadable GLOBAL policies deny delegated reads and are retried.
    """

    def __init__(self, vibe_fs: "VibeFS"):
        self._vibe_fs = vibe_fs
        self._policies: OrderedDict[tuple[str, str], _CacheEntry] = OrderedDict()
        self._lock = threading.Lock()
        self._revision = 0

    def for_owner(
        self,
        ctx: RequestContext,
        owner_user_id: Optional[str] = None,
    ) -> GlobalAccessPolicy:
        """Return the snapshot for one owner, reloading it after the TTL."""
        owner = ctx.user.user_id if owner_user_id is None else owner_user_id
        key = (ctx.account_id, owner)
        while True:
            with self._lock:
                now = monotonic()
                entry = self._policies.get(key)
                if entry is not None and now - entry.loaded_at < POLICY_CACHE_TTL_SECONDS:
                    return entry.policy
                self._policies.pop(key, None)
                revision = self._revision
            policy = self._build(key[0], key[1])
            with self._lock:
                if revision != self._revision:
                    continue
                # Retry transient read failures on the next call.
                if policy.status != "unreadable":
                    self._policies[key] = _CacheEntry(policy=policy, loaded_at=now)
                    self._evict_overflow()
                return policy

    def allows(
        self,
        ctx: RequestContext,
        path: str,
        *,
        owner_user_id: Optional[str] = None,
    ) -> bool:
        """Evaluate one owner-relative path; every non-valid policy denies."""
        return bool(self.for_owner(ctx, owner_user_id).allows_path(path))

    def allows_uri(self, ctx: RequestContext, uri: str) -> bool:
        """Evaluate a user-namespace URI by deriving its owner and relative path."""
        owner = owner_fields_for_uri(uri).get("owner_user_id")
        if not owner:
            return False
        relative = relative_uri_path(f"vibe://user/{owner}", uri)
        if relative:
            return self.allows(ctx, relative, owner_user_id=owner)
        policy = self.for_owner(ctx, owner)
        if policy.status != "valid":
            return False
        return policy.default == "allow"

    def status(
        self,
        ctx: RequestContext,
        owner_user_id: Optional[str] = None,
    ) -> str:
        """Return the current cache status for one owner."""
        return str(self.for_owner(ctx, owner_user_id).status)

    def refresh(
        self,
        ctx: RequestContext,
        owner_user_id: Optional[str] = None,
    ) -> bool:
        """Reload one owner's policy now, ignoring the TTL."""
        self.invalidate(ctx, owner_user_id)
        return self.status(ctx, owner_user_id) == "valid"

    def invalidate(
        self,
        ctx: RequestContext,
        owner_user_id: Optional[str] = None,
    ) -> None:
        """Drop one cached entry after its policy file changes."""
        owner = ctx.user.user_id if owner_user_id is None else owner_user_id
        with self._lock:
            self._revision += 1
            self._policies.pop((ctx.account_id, owner), None)

    def invalidate_account(self, account_id: str) -> None:
        """Drop every cached policy belonging to an account."""
        with self._lock:
            self._revision += 1
            stale = [key for key in self._policies if key[0] == account_id]
            for key in stale:
                del self._policies[key]

    def clear(self) -> None:
        """Drop every cached policy."""
        with self._lock:
            self._revision += 1
            self._policies.clear()

    def _evict_overflow(self) -> None:
        """Evict the oldest entries while the registry exceeds its bound."""
        while len(self._policies) > POLICY_CACHE_MAX_ENTRIES:
            (account_id, owner_user_id), _ = self._policies.popitem(last=False)
            LOGGER.info(
                "Data policy cache evicted the oldest entry: account=%s owner=%s size=%d max=%d",
                account_id,
                owner_user_id,
                len(self._policies),
                POLICY_CACHE_MAX_ENTRIES,
            )

    def _build(self, account_id: str, owner_user_id: str) -> GlobalAccessPolicy:
        owner_ctx = RequestContext(
            user=UserIdentifier(account_id, owner_user_id),
            role=Role.USER,
        )
        uri = _POLICY_URI.format(owner_user_id=owner_user_id)
        agfs_path = self._vibe_fs._uri_to_path(uri, ctx=owner_ctx)
        try:
            # Encrypted backends need the account context to decrypt the policy
            # source. The account is already encoded in ``agfs_path``; pass it
            # explicitly so the read does not fail with a missing FsContext.
            raw = self._vibe_fs.agfs.read(
                agfs_path,
                ctx={"account_id": account_id},
            )
        except Exception as exc:
            if is_not_found_error(exc):
                return global_policy_from_source(None)
            return global_policy_from_source(None, read_error=str(exc))
        return global_policy_from_source(raw)


__all__ = [
    "POLICY_CACHE_MAX_ENTRIES",
    "POLICY_CACHE_TTL_SECONDS",
    "UserDataPolicyService",
    "ensure_global_policy_file",
    "is_user_global_policy_uri",
]
