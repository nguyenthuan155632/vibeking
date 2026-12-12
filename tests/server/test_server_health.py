# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

"""Tests for server infrastructure: health, system status, middleware, error handling."""

import asyncio
import time
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import httpx
import pytest

from vibeking.server.app import create_app
from vibeking.server.config import ServerConfig
from vibeking.server.runtime import ServerRuntime
from vibeking.service.core import VibeKingService
from vibeking_cli.utils.config.vibe_king_config import (
    VibeKingConfig,
    VibeKingConfigSingleton,
)


async def test_health_endpoint(client: httpx.AsyncClient):
    resp = await client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["auth_mode"] == "dev"


@pytest.mark.parametrize("roles", [["api"], ["queue_worker"], ["scheduler"]])
async def test_system_status(app, roles):
    node = create_app(config=ServerConfig(roles=roles))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=node), base_url="http://test"
    ) as client:
        resp = await client.get("/api/v1/system/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["result"]["initialized"] is True


@pytest.mark.parametrize(
    ("method", "path", "json"),
    [
        ("POST", "/api/v1/system/backend/sync-status", {"uri": "vibe://resources"}),
        ("POST", "/api/v1/system/backend/sync-retry", {"uri": "vibe://resources"}),
        ("GET", "/api/v1/system/sync/vibe://resources", None),
        ("POST", "/api/v1/system/sync/vibe://resources/retry", None),
    ],
)
async def test_removed_sync_routes_return_404(
    client: httpx.AsyncClient,
    method: str,
    path: str,
    json: dict | None,
):
    """Removed V1 sync routes must stay unregistered."""
    resp = await client.request(method, path, json=json)
    assert resp.status_code == 404


async def test_process_time_header(client: httpx.AsyncClient):
    resp = await client.get("/health")
    assert "x-process-time" in resp.headers
    value = float(resp.headers["x-process-time"])
    assert value >= 0


async def test_vibeking_error_handler(client: httpx.AsyncClient):
    """Requesting a non-existent resource should return structured error."""
    resp = await client.get(
        "/api/v1/fs/stat", params={"uri": "vibe://resources/nonexistent/path"}
    )
    assert resp.status_code == 404
    body = resp.json()
    assert body["status"] == "error"
    assert body["error"]["code"] is not None


@pytest.mark.parametrize("roles", [["queue_worker"], ["scheduler"]])
async def test_non_api_route_access(roles):
    app = create_app(config=ServerConfig(roles=roles))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        for path in (
            "/this/route/does/not/exist",
            "/api/v1/tasks",
            "/api/v1/admin/ttl/configuration",
            "/mcp",
            "/docs",
            "/redoc",
            "/openapi.json",
            "/studio",
            "/gateway/v1/models",
            "/authorize",
            "/favicon.ico",
        ):
            assert (await client.get(path)).status_code == 404, path


async def test_lifespan_retains_storage_when_service_close_cancelled(monkeypatch):
    service = Mock(spec=VibeKingService, _initialized=False)
    service.stop_background = AsyncMock(side_effect=asyncio.CancelledError("shutdown"))
    monkeypatch.setattr(ServerRuntime, "start", AsyncMock())
    monkeypatch.setattr(VibeKingConfigSingleton, "_instance", VibeKingConfig.from_dict({}))
    app = create_app(config=ServerConfig(), service=service)

    with pytest.raises(asyncio.CancelledError, match="shutdown"):
        async with app.router.lifespan_context(app):
            pass
    service.release_storage.assert_not_called()


@pytest.mark.parametrize(
    "roles, enable_default_resources, explicit_cluster_resources",
    [
        (["api"], True, False),
        (["api"], False, False),
        (["queue_worker"], False, True),
        (["scheduler"], False, False),
    ],
)
async def test_readiness_tracks_startup_and_filesystem_health(
    monkeypatch, enable_default_resources, explicit_cluster_resources, roles
):
    filesystem = SimpleNamespace(
        ls=AsyncMock(return_value=[]),
        agfs=SimpleNamespace(ls=Mock(return_value=[])),
        _get_vector_store=lambda: SimpleNamespace(health_check=AsyncMock(return_value=True)),
    )
    values = {"enable_default_resources": enable_default_resources}
    if explicit_cluster_resources:
        values["storage"] = {"vectordb": {"backend": "local"}}
    config = VibeKingConfig.from_dict(values)
    service = SimpleNamespace(
        _initialized=False,
        _config=config,
        embedding_provider=object(),
    )
    monkeypatch.setattr(VibeKingConfigSingleton, "_instance", config)
    monkeypatch.setattr("vibeking.server.dependencies._service", service)
    monkeypatch.setattr("vibeking.server.routers.system.get_vibe_fs", lambda: filesystem)
    monkeypatch.setattr(
        "vibeking_cli.utils.ollama.detect_ollama_in_config",
        lambda config: (False, None, None),
    )

    app = create_app(config=ServerConfig(roles=roles), service=service)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        liveness = await client.get("/health")
        assert liveness.status_code == 200
        assert liveness.json()["healthy"] is True
        initializing = await client.get("/ready")
        assert initializing.status_code == 503
        assert initializing.json() == {"status": "not_ready", "reason": "initializing"}
        filesystem.ls.assert_not_awaited()

        service._initialized = True
        ready = await client.get("/ready")
        assert ready.status_code == 200
        assert ready.json() == {
            "status": "ready",
            "checks": {
                "agfs": {"status": "ok", "checks": {"filesystem": "ok"}},
                "embedding": "ok",
                **({"ollama": "not_configured"} if enable_default_resources else {}),
                "vectordb": "ok" if config.storage.vectordb is not None else "not_configured",
            },
        }

        if enable_default_resources:
            filesystem.ls.side_effect = OSError("storage unavailable")
        else:
            filesystem.agfs.ls.side_effect = OSError("storage unavailable")
        unavailable = await client.get("/ready")
        assert unavailable.status_code == 503
        assert unavailable.json()["status"] == "not_ready"
        assert unavailable.json()["checks"]["agfs"] == {
            "status": "error",
            "checks": {"filesystem": "error"},
        }
        assert (await client.get("/health")).status_code == 200


async def test_slow_init_does_not_block_health(monkeypatch):
    """Health endpoint responds quickly even when initialization is slow."""

    # Health is stateless — it doesn't call get_service() or depend on _initialized
    class MockService:
        _initialized = False

    service = MockService()
    monkeypatch.setattr("vibeking.server.dependencies._service", service)

    app = create_app(config=ServerConfig(), service=service)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        start = time.perf_counter()
        resp = await client.get("/health")
        elapsed = time.perf_counter() - start

        assert resp.status_code == 200
        # Health responds instantly since it's stateless (no service dependency)
        assert elapsed < 0.5
