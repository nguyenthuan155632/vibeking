# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Assembly and lifecycle ownership for one hosted VibeKing execution environment."""

from contextlib import AsyncExitStack

from fastapi import FastAPI

from vibeking.server.config import ServerConfig
from vibeking.server.dependencies import set_service
from vibeking.service.core import VibeKingService
from vibeking_cli.utils import get_logger
from vibeking_cli.utils.logger import init_otel_log_handler_from_server_config

logger = get_logger(__name__)


def _validate_startup_models() -> None:
    """Fail before serving when the configured models or vector store are incomplete."""
    from vibeking.config.binding import validate_cluster_resources
    from vibeking_cli.utils.config import get_vibeking_config

    try:
        validate_cluster_resources(get_vibeking_config())
    except ValueError as error:
        raise ValueError(
            f"The server requires valid VLM, Embedding, and VectorDB configuration: {error}"
        ) from error


class ServerRuntime:
    """Own one app lifespan, optionally borrowing caller-owned core storage."""

    def __init__(
        self, app: FastAPI, service: VibeKingService, config: ServerConfig, *, owns_service: bool
    ) -> None:
        self.app = app
        self.service = service
        self.config = config.model_copy(deep=True)
        self.owns_service = owns_service
        self._stack = AsyncExitStack()
        self._mcp_stack = AsyncExitStack()

    def _mount_ttl_routes(self) -> None:
        if "api" in self.config.roles and self.service.ttl_adapter is not None:
            from vibeking.ttl.internal import router

            self.app.include_router(router)

    async def wire(self) -> None:
        """Wire the services that depend on the host before recovery."""
        _validate_startup_models()
        self.service.wire_runtime()
        self.app.state.ttl_adapter = self.service.ttl_adapter
        self._mount_ttl_routes()
        await self.service.apply_agent_evolution_config()

    async def start(self) -> None:
        from vibeking.server.temp_upload_store import TempUploadStore

        app, service, config, stack = self.app, self.service, self.config, self._stack
        service.configure_runtime(config)
        service.pack_tasks.upload_store = TempUploadStore.build(app.state.config)
        set_service(service)
        await service.initialize()

        from vibeking.metrics.global_api import (
            init_metrics_from_server_config,
            shutdown_metrics_async,
        )
        from vibeking.observability.usage_audit import (
            init_usage_audit_from_server_config,
            shutdown_usage_audit,
        )

        stack.push_async_callback(shutdown_metrics_async, app=app)
        if config.observability.metrics.enabled:
            from vibeking.metrics.core.runtime import (
                install_executor_monitor,
                uninstall_executor_monitor,
            )

            install_executor_monitor()
            stack.callback(uninstall_executor_monitor)
        init_metrics_from_server_config(config, app=app, service=service)
        stack.push_async_callback(shutdown_usage_audit, app=app)
        await init_usage_audit_from_server_config(config, app=app, service=service)
        from vibeking.observability.reporting import start_reporting, stop_reporting

        stack.push_async_callback(stop_reporting)
        app.state.event_reporter = await start_reporting(config.observability.reporting)
        from vibeking.telemetry import tracer_module

        tracer_module.init_tracer_from_server_config(config)
        init_otel_log_handler_from_server_config(config)
        if "api" in config.roles:
            from vibeking.server.mcp_endpoint import mcp_lifespan

            await self._mcp_stack.enter_async_context(mcp_lifespan())
            stack.push_async_callback(self._mcp_stack.aclose)
        await self.wire()
        await service.recover()
        await service.start_background(
            queue_worker="queue_worker" in config.roles,
            scheduler="scheduler" in config.roles,
        )

    async def close(self) -> None:
        """Drain execution, close host stores, then release core resources."""
        # Do not close dependencies while their execution is still running.
        try:
            await self.service.stop_background()
            self.service.detach_runtime()
        except BaseException:
            # MCP must exit in this task; retain dependencies of unsettled writers.
            await self._mcp_stack.aclose()
            raise
        try:
            await self._stack.aclose()
        finally:
            await self.service.release_runtime()
            if self.owns_service:
                await self.service.release_storage()
