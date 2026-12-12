# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Server configuration and restart endpoints, available only from this machine."""

import asyncio
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request
from fastapi import Response as HTTPResponse
from pydantic import BaseModel, Field

from vibeking.config.scope import ConfigScope
from vibeking.config.validate import ConfigPatchError
from vibeking.server.auth import require_same_machine
from vibeking.server.config import validate_config_input
from vibeking.server.dependencies import get_service
from vibeking.server.models import Response
from vibeking_cli.exceptions import FailedPreconditionError, InvalidArgumentError

router = APIRouter(
    prefix="/api/v1/admin", tags=["admin"], dependencies=[Depends(require_same_machine)]
)


class ConfigPatchRequest(BaseModel):
    """A three-state sparse PATCH over a config scope's ``RuntimeField`` surface.

    The body is an arbitrary nested object; structural validity (which paths may
    be touched, create-only gating) is enforced by the runtime config manager's
    ``validate_request`` hook, and semantic validity by re-parsing the merged
    config. ``extra`` is intentionally permissive here because the allowlist is
    the model surface, not this envelope.
    """

    settings: dict[str, Any] = Field(default_factory=dict)
    revision: str | None = None
    content: str | None = None


def _get_runtime_config_manager():
    """Return the live runtime config manager, or fail with a clear precondition."""
    service = get_service()
    manager = service.runtime_config_manager
    if manager is None:
        raise FailedPreconditionError("Runtime config manager is not initialized.")
    return manager


class ModelConnectionTestRequest(BaseModel):
    kind: Literal["vlm", "embedding"]
    config: dict[str, Any]
    fallback: dict[str, Any] = Field(default_factory=dict)
    thinking: bool | None = None
    mode: Literal["dense", "sparse", "hybrid"] = "dense"


@router.post("/configuration/test-model", include_in_schema=False)
async def test_model_configuration(
    body: ModelConnectionTestRequest,
    request: Request,
    response: HTTPResponse,
):
    """Private Studio operation; drafts are never saved or installed at runtime."""
    from vibeking.server.model_connection_test import probe_model

    response.headers["Cache-Control"] = "no-store"
    result = await probe_model(body.kind, body.config, body.fallback, body.thinking, body.mode)
    return Response(status="ok", result=result)


@router.get("/configuration")
async def get_cluster_configuration(
    request: Request,
    response: HTTPResponse,
    source: str = Query("runtime", pattern="^(runtime|file)$"),
    account_id: str | None = Query(None),
):
    """Return the cluster layer's explicit runtime configuration."""
    runtime_config = _get_runtime_config_manager()
    if source == "file":
        from vibeking.config.config_file import read_config_file

        response.headers["Cache-Control"] = "no-store"
        try:
            result = await asyncio.to_thread(
                read_config_file, getattr(request.app.state, "server_config_overrides", None)
            )
        except (ValueError, OSError) as exc:
            raise FailedPreconditionError(
                "Cannot read the server startup configuration file"
            ) from exc
        cluster = await runtime_config.get_settings(ConfigScope.cluster())
        account = (
            await runtime_config.get_settings(ConfigScope.account(account_id)) if account_id else {}
        )
        model_kinds = ("vlm", "embedding", "query_planner", "rerank")
        result["overrides"] = {
            "cluster": [key for key in model_kinds if (cluster or {}).get(key) is not None],
            "account": [key for key in model_kinds if (account or {}).get(key) is not None],
        }
        result["restart"] = request.app.state.restart_controller.status()
        return Response(status="ok", result=result)
    settings = await runtime_config.get_settings(ConfigScope.cluster())
    return Response(status="ok", result={"settings": settings})


class RestartRequest(BaseModel):
    revision: str = Field(min_length=1)


@router.post("/restart", status_code=202)
async def restart_server(
    body: RestartRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    response: HTTPResponse,
):
    from vibeking.config.config_file import preview_config_file, read_config_file

    controller = request.app.state.restart_controller
    server_overrides = getattr(request.app.state, "server_config_overrides", None)
    if controller.shutdown is None:
        raise FailedPreconditionError(
            "Remote restart requires the single-worker vibeking-server CLI"
        )
    async with controller.lock:
        try:
            config = await asyncio.to_thread(read_config_file, server_overrides)
            if config["revision"] != body.revision:
                raise ValueError("ov.conf changed; reload before restarting")
            await asyncio.to_thread(preview_config_file, config["content"], {}, server_overrides)
            if controller.recovery is not None and not controller.requested:
                await asyncio.to_thread(controller.recovery.prepare, body.revision)
        except ValueError as exc:
            raise InvalidArgumentError(str(exc)) from exc
        except OSError as exc:
            raise FailedPreconditionError(
                "Cannot read the server startup configuration file"
            ) from exc
        # Runs after the accepted response has been sent. Uvicorn drains active
        # requests before the CLI replaces itself.
        result = controller.request()
        background_tasks.add_task(controller.stop)
        response.headers["Cache-Control"] = "no-store"
        return Response(status="ok", result=result)


@router.patch("/configuration")
async def patch_cluster_configuration(
    body: ConfigPatchRequest,
    request: Request,
    response: HTTPResponse,
    source: str = Query("runtime", pattern="^(runtime|file)$"),
    dry_run: bool = Query(False),
):
    """Apply a three-state PATCH to the cluster configuration layer."""
    validate_config_input(body.settings, body.content)
    if dry_run and (source != "file" or body.content is None):
        raise InvalidArgumentError("dry_run requires source=file and full file content")
    if source == "file":
        from vibeking.config.config_file import preview_config_file, save_config_file

        server_overrides = getattr(request.app.state, "server_config_overrides", None)
        async with request.app.state.restart_controller.lock:
            if request.app.state.restart_controller.requested:
                raise FailedPreconditionError("Server restart is already in progress")
            response.headers["Cache-Control"] = "no-store"
            try:
                if dry_run:
                    result = await asyncio.to_thread(
                        preview_config_file, body.content, body.settings, server_overrides
                    )
                else:
                    if body.content is None or body.settings:
                        raise ValueError("File saves require full content and no model settings")
                    result = await asyncio.to_thread(
                        save_config_file, body.content, body.revision or "", server_overrides
                    )
            except ValueError as exc:
                raise InvalidArgumentError(str(exc)) from exc
            except OSError as exc:
                raise FailedPreconditionError(
                    "Cannot write ov.conf; check file and directory permissions"
                ) from exc
            return Response(status="ok", result=result)
    if body.content is not None:
        raise InvalidArgumentError("Full file content requires source=file")
    runtime_config = _get_runtime_config_manager()
    try:
        if "ttl" in body.settings:
            from vibeking.ttl.wiring import get_ttl_adapter

            await get_ttl_adapter().patch_configuration(body.settings)
        else:
            await runtime_config.patch_cluster(body.settings)
    except (ConfigPatchError, ValueError) as exc:
        raise InvalidArgumentError(str(exc)) from exc
    settings = await runtime_config.get_settings(ConfigScope.cluster())
    return Response(status="ok", result={"settings": settings})
