# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

"""Server configuration and restart routes (vibeking/server/routers/admin.py)."""

import hashlib
import json
import os
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import httpx
import pytest

from vibeking.config.binding import manager_over_source
from vibeking.config.config_file import read_config_file
from vibeking.config.scope import ConfigScope
from vibeking.config.source import MemoryConfigSource
from vibeking.server.app import create_app
from vibeking.server.config import ServerConfig
from vibeking.server.dependencies import set_service
from vibeking.server.restart import RestartController, RestartRecovery
from vibeking_cli.utils.config import get_vibeking_config
from vibeking_cli.utils.config.vibe_king_config import VibeKingConfig, VibeKingConfigSingleton

URL = "/api/v1/admin/configuration"
RESTART = "/api/v1/admin/restart"
PROBE = f"{URL}/test-model"
FILE = {"source": "file"}


@pytest.fixture
async def manager(monkeypatch, tmp_path):
    config = VibeKingConfig.from_dict(
        {
            "storage": {"workspace": str(tmp_path)},
            "vlm": {"provider": "openai", "model": "gpt-4o", "api_key": "file-secret"},
            "embedding": {
                "dense": {
                    "provider": "openai",
                    "model": "embedding",
                    "api_key": "test-key",
                    "dimension": 8,
                }
            },
        }
    )
    monkeypatch.setattr(VibeKingConfigSingleton, "_instance", config)
    manager = manager_over_source(MemoryConfigSource())
    await manager.initialize()
    return manager


@pytest.fixture
async def app(manager):
    service = SimpleNamespace(runtime_config_manager=manager)
    app = create_app(config=ServerConfig(), service=service)
    set_service(service)
    yield app
    set_service(None)


@pytest.fixture
async def client(app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:1933"
    ) as client:
        yield client


@pytest.fixture
def config_path(monkeypatch, tmp_path):
    path = tmp_path / "ov.conf"
    path.write_text(
        json.dumps(
            {
                "server": {"port": 1933},
                "vlm": {"provider": "openai", "model": "gpt-4o", "api_key": "file-secret"},
            }
        )
    )
    monkeypatch.setattr(VibeKingConfigSingleton, "_config_file", path)
    monkeypatch.setattr(VibeKingConfigSingleton, "_config_file_content", path.read_bytes())
    return path


@pytest.mark.parametrize(
    "headers", [{"Origin": "https://evil.example"}, {"Host": "evil.example:1933"}]
)
async def test_routes_reject_callers_outside_this_machine(client, app, config_path, headers):
    stopped = Mock()
    app.state.restart_controller = RestartController(stopped)
    before = config_path.read_bytes()
    for method, url, body in (
        ("GET", URL, None),
        ("PATCH", URL, {"settings": {}}),
        ("POST", PROBE, {"kind": "vlm", "config": {}}),
        ("POST", RESTART, {"revision": "r"}),
    ):
        response = await client.request(method, url, params=FILE, json=body, headers=headers)
        assert response.status_code == 403, (method, url, response.text)
        assert "file-secret" not in response.text
    assert config_path.read_bytes() == before
    stopped.assert_not_called()


@pytest.mark.parametrize("path", ["accounts", "agent-evolution", "global-identities", "migrate"])
async def test_account_management_routes_are_gone(client, path):
    assert (await client.get(f"/api/v1/admin/{path}")).status_code == 404


async def test_file_configuration_reports_overrides_and_checks_revision(
    client, manager, config_path
):
    await manager._source.update(
        ConfigScope.cluster(), lambda _: {"query_planner": {"model": "planner-override"}}
    )
    response = await client.get(URL, params=FILE)
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store"
    result = response.json()["result"]
    assert result["content"] == config_path.read_text()
    assert result["overrides"]["cluster"] == ["query_planner"]

    before = config_path.read_bytes()
    content = json.dumps({**json.loads(result["content"]), "server": {"port": 1934}})
    preview_params = {**FILE, "dry_run": True}
    preview = await client.patch(URL, params=preview_params, json={"content": content})
    assert preview.status_code == 200, preview.text
    assert config_path.read_bytes() == before

    body = {"content": content, "revision": result["revision"]}
    for params, rejected_body in (
        ({"dry_run": True}, {"content": content}),
        (preview_params, {"settings": {}}),
        (FILE, {**body, "settings": {"vlm": {"timeout": 1}}}),
        ({}, body),
        (preview_params, {"content": '{"server":{"port":"bad"}}'}),
        (preview_params, {"content": '{"server":{"host":"0.0.0.0"}}'}),
        (preview_params, {"content": '{"server":{"root_api_key":"k"}}'}),
    ):
        rejected = await client.patch(URL, params=params, json=rejected_body)
        assert rejected.status_code == 400, (params, rejected_body, rejected.text)
        assert config_path.read_bytes() == before

    saved = await client.patch(URL, params=FILE, json=body)
    assert saved.status_code == 200, saved.text
    assert saved.json()["result"]["restart_required"]
    assert config_path.read_text() == content
    assert config_path.with_name("ov.conf.studio.bak").read_bytes() == before
    assert (await client.patch(URL, params=FILE, json=body)).status_code == 400


async def test_restart_checks_the_revision_and_backs_up_the_file(
    client, app, config_path, monkeypatch
):
    monkeypatch.delenv("VIBEKING_RESTART_RECOVERY", raising=False)
    monkeypatch.delenv("VIBEKING_RESTART_ROLLED_BACK", raising=False)
    stopped = Mock()
    controller = RestartController(stopped, RestartRecovery())
    app.state.restart_controller = controller
    revision = read_config_file({})["revision"]
    assert (await client.get(URL, params=FILE)).json()["result"]["restart"]["supported"]

    assert (await client.post(RESTART, json={"revision": "stale"})).status_code == 400
    stopped.assert_not_called()

    original = config_path.read_bytes()
    accepted = await client.post(RESTART, json={"revision": revision})
    assert accepted.status_code == 202, accepted.text
    assert accepted.json()["result"]["instance_id"] == controller.instance_id
    stopped.assert_called_once()
    recovery = json.loads(os.environ["VIBEKING_RESTART_RECOVERY"])
    assert recovery["revision"] == revision
    with open(recovery["backup"], "rb") as backup:
        assert backup.read() == original

    blocked = await client.patch(
        URL, params=FILE, json={"revision": revision, "content": original.decode()}
    )
    assert blocked.status_code == 412


async def test_restart_unsupported_or_invalid_file_does_not_stop(client, app, config_path):
    assert not (await client.get(URL, params=FILE)).json()["result"]["restart"]["supported"]
    assert (await client.post(RESTART, json={"revision": "r"})).status_code == 412

    stopped = Mock()
    app.state.restart_controller = RestartController(stopped)
    for server in ({"port": "bad"}, {"host": "0.0.0.0"}, {"root_api_key": "k"}):
        config_path.write_text(json.dumps({"server": server}))
        revision = hashlib.sha256(config_path.read_bytes()).hexdigest()
        response = await client.post(RESTART, json={"revision": revision})
        assert response.status_code == 400, response.text
    stopped.assert_not_called()


async def test_model_probe_passes_the_draft_without_saving(client, app, config_path, monkeypatch):
    probe = AsyncMock(return_value={"ok": True, "ms": 12})
    monkeypatch.setattr("vibeking.server.model_connection_test.probe_model", probe)
    assert PROBE not in app.openapi()["paths"]
    original_vlm = get_vibeking_config().vlm.model_dump()
    before = config_path.read_bytes()
    body = {
        "kind": "vlm",
        "config": {"provider": "openai", "model": "draft-model", "api_key": "draft-secret"},
        "fallback": {"model": "o3"},
        "thinking": True,
    }
    response = await client.post(PROBE, json=body)
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["result"] == {"ok": True, "ms": 12}
    probe.assert_awaited_once_with("vlm", body["config"], body["fallback"], True, "dense")
    assert config_path.read_bytes() == before
    assert get_vibeking_config().vlm.model_dump() == original_vlm
