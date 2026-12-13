# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""
Pack Service for VibeKing.

Provides vkpack export/import and backup/restore operations (single-file and multi-part).
"""

from __future__ import annotations

from typing import Any, AsyncContextManager, Awaitable, Callable, Optional

from vibeking.server.identity import RequestContext, Role
from vibeking.storage.vkpack.format import (
    VKPACK_DEFAULT_MAX_SINGLE_FILE_BYTES,
    VKPACK_DEFAULT_PART_SIZE_BYTES,
)
from vibeking.storage.vkpack.operations import (
    backup_vkpack as local_backup_vkpack,
)
from vibeking.storage.vkpack.operations import (
    backup_vkpack_bundle as local_backup_vkpack_bundle,
)
from vibeking.storage.vkpack.operations import (
    export_vkpack as local_export_vkpack,
)
from vibeking.storage.vkpack.operations import (
    export_vkpack_bundle as local_export_vkpack_bundle,
)
from vibeking.storage.vkpack.operations import (
    import_vkpack as local_import_vkpack,
)
from vibeking.storage.vkpack.operations import (
    import_vkpack_bundle as local_import_vkpack_bundle,
)
from vibeking.storage.vkpack.operations import (
    restore_vkpack as local_restore_vkpack,
)
from vibeking.storage.vkpack.operations import (
    restore_vkpack_bundle as local_restore_vkpack_bundle,
)
from vibeking.storage.vibe_fs import VibeFS
from vibeking_cli.exceptions import NotInitializedError, PermissionDeniedError
from vibeking_cli.utils import get_logger

logger = get_logger(__name__)


class PackService:
    """VKPack export/import and backup/restore service."""

    def __init__(
        self,
        vibe_fs: Optional[VibeFS] = None,
        vector_store=None,
        vector_config_resolver=None,
        max_single_file_bytes: int = VKPACK_DEFAULT_MAX_SINGLE_FILE_BYTES,
        default_part_size_bytes: int = VKPACK_DEFAULT_PART_SIZE_BYTES,
    ):
        self._vibe_fs = vibe_fs
        self._vector_store = vector_store
        self._vector_config_resolver = vector_config_resolver
        self.max_single_file_bytes = max_single_file_bytes
        self.default_part_size_bytes = default_part_size_bytes

    def set_vibe_fs(self, vibe_fs: VibeFS) -> None:
        """Set VibeFS instance (for deferred initialization)."""
        self._vibe_fs = vibe_fs

    def set_dependencies(
        self,
        vibe_fs: VibeFS,
        vector_store=None,
        vector_config_resolver=None,
    ) -> None:
        """Set pack service dependencies."""
        self._vibe_fs = vibe_fs
        self._vector_store = vector_store
        self._vector_config_resolver = vector_config_resolver

    def set_pack_config(self, pack_config: Any) -> None:
        """Apply PackConfig sizing thresholds."""
        if pack_config is None:
            return
        self.max_single_file_bytes = pack_config.max_single_file_bytes
        self.default_part_size_bytes = pack_config.default_part_size_bytes

    def _ensure_initialized(self) -> VibeFS:
        """Ensure VibeFS is initialized."""
        if not self._vibe_fs:
            raise NotInitializedError("VibeFS")
        return self._vibe_fs

    @staticmethod
    def _account_maintenance_ctx(ctx: RequestContext) -> RequestContext:
        """Use account-wide authority for backup/restore without changing URI ownership."""
        if ctx.role not in {Role.ROOT, Role.ADMIN}:
            raise PermissionDeniedError("VKPack backup and restore require ROOT or ADMIN role")
        return RequestContext(
            user=ctx.user,
            role=Role.ROOT,
            # ROOT opens user namespaces but does not inherit ADMIN's resource
            # ACL authority. Account maintenance must include restricted resources.
            bypass_acl=True,
        )

    async def export_vkpack(
        self,
        uri: str,
        to: str,
        ctx: RequestContext,
        include_vectors: bool = False,
    ) -> str:
        """Export specified context path as a single .vkpack file."""
        vibe_fs = self._ensure_initialized()
        return await local_export_vkpack(
            vibe_fs,
            uri,
            to,
            ctx=ctx,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            include_vectors=include_vectors,
            max_single_file_bytes=self.max_single_file_bytes,
        )

    async def export_vkpack_bundle(
        self,
        uri: str,
        ctx: RequestContext,
        *,
        max_part_size: Optional[int] = None,
        include_vectors: bool = False,
        on_part_ready: Callable[[dict[str, Any], str], Awaitable[None]] | None = None,
        output_dir: str | None = None,
    ) -> dict[str, Any]:
        """Export specified context path as a multi-part VKPack v3 bundle."""
        vibe_fs = self._ensure_initialized()
        return await local_export_vkpack_bundle(
            vibe_fs,
            uri,
            ctx=ctx,
            max_part_size=max_part_size or self.default_part_size_bytes,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            include_vectors=include_vectors,
            on_part_ready=on_part_ready,
            output_dir=output_dir,
        )

    async def backup_vkpack(
        self,
        to: str,
        ctx: RequestContext,
        include_vectors: bool = False,
    ) -> str:
        """Back up the current account as a single restore-only .vkpack file."""
        vibe_fs = self._ensure_initialized()
        maintenance_ctx = self._account_maintenance_ctx(ctx)
        return await local_backup_vkpack(
            vibe_fs,
            to,
            ctx=maintenance_ctx,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            include_vectors=include_vectors,
            max_single_file_bytes=self.max_single_file_bytes,
        )

    async def backup_vkpack_bundle(
        self,
        ctx: RequestContext,
        *,
        max_part_size: Optional[int] = None,
        include_vectors: bool = False,
        on_part_ready: Callable[[dict[str, Any], str], Awaitable[None]] | None = None,
        output_dir: str | None = None,
    ) -> dict[str, Any]:
        """Back up the current account as a multi-part VKPack v3 bundle."""
        vibe_fs = self._ensure_initialized()
        maintenance_ctx = self._account_maintenance_ctx(ctx)
        return await local_backup_vkpack_bundle(
            vibe_fs,
            ctx=maintenance_ctx,
            max_part_size=max_part_size or self.default_part_size_bytes,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            include_vectors=include_vectors,
            on_part_ready=on_part_ready,
            output_dir=output_dir,
        )

    async def import_vkpack(
        self,
        file_path: str,
        parent: str,
        ctx: RequestContext,
        on_conflict: Optional[str] = None,
        vector_mode: Optional[str] = None,
        on_write: Callable[[str, bool], Awaitable[None]] | None = None,
    ) -> str:
        """Import local single .vkpack file to specified parent path."""
        vibe_fs = self._ensure_initialized()
        return await local_import_vkpack(
            vibe_fs,
            file_path,
            parent,
            on_conflict=on_conflict,
            vector_mode=vector_mode,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            ctx=ctx,
            on_write=on_write,
        )

    async def import_vkpack_bundle(
        self,
        manifest_path: str,
        parent: str,
        ctx: RequestContext,
        *,
        resolve_part: Callable[[int], AsyncContextManager[str]] | None = None,
        expected_part_count: int | None = None,
        on_conflict: Optional[str] = None,
        vector_mode: Optional[str] = None,
        on_write: Callable[[str, bool], Awaitable[None]] | None = None,
    ) -> str:
        """Import a multi-part VKPack v3 bundle to specified parent path."""
        vibe_fs = self._ensure_initialized()
        return await local_import_vkpack_bundle(
            vibe_fs,
            manifest_path,
            parent,
            ctx=ctx,
            resolve_part=resolve_part,
            expected_part_count=expected_part_count,
            on_conflict=on_conflict,
            vector_mode=vector_mode,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            on_write=on_write,
        )

    async def restore_vkpack(
        self,
        file_path: str,
        ctx: RequestContext,
        on_conflict: Optional[str] = None,
        vector_mode: Optional[str] = None,
        on_write: Callable[[str, bool], Awaitable[None]] | None = None,
    ) -> str:
        """Restore a single backup .vkpack file to its original public scope roots."""
        vibe_fs = self._ensure_initialized()
        maintenance_ctx = self._account_maintenance_ctx(ctx)
        return await local_restore_vkpack(
            vibe_fs,
            file_path,
            ctx=maintenance_ctx,
            on_conflict=on_conflict,
            vector_mode=vector_mode,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            on_write=on_write,
        )

    async def restore_vkpack_bundle(
        self,
        manifest_path: str,
        ctx: RequestContext,
        *,
        resolve_part: Callable[[int], AsyncContextManager[str]] | None = None,
        expected_part_count: int | None = None,
        on_conflict: Optional[str] = None,
        vector_mode: Optional[str] = None,
        on_write: Callable[[str, bool], Awaitable[None]] | None = None,
    ) -> str:
        """Restore a multi-part backup VKPack v3 bundle to its original public scope roots."""
        vibe_fs = self._ensure_initialized()
        maintenance_ctx = self._account_maintenance_ctx(ctx)
        return await local_restore_vkpack_bundle(
            vibe_fs,
            manifest_path,
            ctx=maintenance_ctx,
            resolve_part=resolve_part,
            expected_part_count=expected_part_count,
            on_conflict=on_conflict,
            vector_mode=vector_mode,
            vector_store=self._vector_store,
            vector_config_resolver=self._vector_config_resolver,
            on_write=on_write,
        )
