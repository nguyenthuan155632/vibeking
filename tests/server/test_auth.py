# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

"""Request identity and the guards that keep the server on this machine."""

import json
from types import SimpleNamespace

import httpx
import pytest
from fastapi import Depends, FastAPI
from starlette.requests import Request

from tests.server.task_http_helpers import _build_task_http_test_app, _set_fake_task_tracker
from vibeking.server.auth import (
    get_request_context,
    is_same_machine_request,
    require_same_machine,
    resolve_identity,
)
from vibeking.server.config import ServerConfig, load_server_config, validate_server_config
from vibeking.server.identity import ResolvedIdentity, Role
from vibeking.service.task_tracker import get_task_tracker, set_task_tracker
from vibeking_cli.exceptions import InvalidArgumentError, PermissionDeniedError


async def test_requests_need_no_credentials(client: httpx.AsyncClient):
    status = await client.get("/api/v1/system/status")
    assert status.status_code == 200
    assert status.json()["result"]["user"] == "default"
    listing = await client.get("/api/v1/fs/ls", params={"uri": "vibe://"})
    assert listing.status_code == 200 and isinstance(listing.json()["result"], list)


@pytest.mark.parametrize(
    ("headers", "expected"),
    [
        ({}, ("default", "default")),
        ({"X-VibeKing-Account": "  ", "X-VibeKing-User": ""}, ("default", "default")),
        ({"X-VibeKing-Account": "acme", "X-VibeKing-User": "alice"}, ("acme", "alice")),
        ({"X-API-Key": "anything"}, ("default", "default")),
    ],
)
async def test_headers_select_only_the_namespace(headers, expected):
    app = FastAPI()

    @app.get("/who")
    async def who(ctx=Depends(get_request_context)):
        return [ctx.account_id, ctx.user.user_id, str(ctx.role)]

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1"
    ) as client:
        response = await client.get("/who", headers=headers)
    assert response.json() == [*expected, str(Role.ROOT)]


async def test_default_identity_is_the_local_owner():
    identity = await resolve_identity(None, None)
    assert (identity.role, identity.account_id, identity.user_id) == (
        Role.ROOT,
        "default",
        "default",
    )


async def test_actor_peer_header_sets_request_context_scope():
    request = Request({"type": "http", "path": "/", "query_string": b"", "headers": []})
    identity = ResolvedIdentity(role=Role.USER, account_id="acme", user_id="alice")

    for header, expected in (("web-visitor-alice", "web-visitor-alice"), ("  ", None)):
        ctx = await get_request_context(request, identity, header, None, None)
        assert ctx.actor_peer_id == expected
    with pytest.raises(InvalidArgumentError, match="path separators"):
        await get_request_context(request, identity, "bad/peer", None, None)


async def test_task_endpoints_are_user_scoped():
    """Callers must not see another user's background tasks."""
    set_task_tracker(None)
    _set_fake_task_tracker()
    account_id = "acme"
    tracker = get_task_tracker()
    alice_task = await tracker.create(
        "session_commit",
        resource_id="alice-session",
        account_id=account_id,
        user_id="alice",
    )
    bob_task = await tracker.create(
        "session_commit",
        resource_id="bob-session",
        account_id=account_id,
        user_id="bob",
    )

    alice_app = _build_task_http_test_app(
        ResolvedIdentity(role=Role.USER, account_id=account_id, user_id="alice")
    )
    bob_app = _build_task_http_test_app(
        ResolvedIdentity(role=Role.USER, account_id=account_id, user_id="bob")
    )
    alice_transport = httpx.ASGITransport(app=alice_app)
    bob_transport = httpx.ASGITransport(app=bob_app)

    async with httpx.AsyncClient(
        transport=alice_transport, base_url="http://testserver"
    ) as alice_client:
        alice_get = await alice_client.get(f"/api/v1/tasks/{alice_task.task_id}")
        assert alice_get.status_code == 200
        assert alice_get.json()["result"]["resource_id"] == "alice-session"
        assert "execution_events" not in alice_get.json()["result"]
        with_events = await alice_client.get(
            f"/api/v1/tasks/{alice_task.task_id}?include_events=true"
        )
        assert with_events.json()["result"]["execution_events"]["items"][0]["kind"] == "created"

        alice_list = await alice_client.get("/api/v1/tasks")
        assert alice_list.status_code == 200
        assert {task["task_id"] for task in alice_list.json()["result"]} == {alice_task.task_id}
        assert all("execution_events" not in task for task in alice_list.json()["result"])

    async with httpx.AsyncClient(
        transport=bob_transport, base_url="http://testserver"
    ) as bob_client:
        bob_get_other = await bob_client.get(f"/api/v1/tasks/{alice_task.task_id}")
        assert bob_get_other.status_code == 404
        bob_events = await bob_client.get(f"/api/v1/tasks/{alice_task.task_id}?include_events=true")
        assert bob_events.status_code == 404

        bob_list = await bob_client.get("/api/v1/tasks")
        assert bob_list.status_code == 200
        assert {task["task_id"] for task in bob_list.json()["result"]} == {bob_task.task_id}

    set_task_tracker(None)


def _local_request(client="127.0.0.1", host="127.0.0.1:1999", origin=None):
    headers = {"host": host}
    if origin is not None:
        headers["origin"] = origin
    return SimpleNamespace(client=SimpleNamespace(host=client), headers=headers)


@pytest.mark.parametrize(
    ("client", "host", "origin"),
    [
        ("127.0.0.1", "127.0.0.1:1999", None),
        ("127.0.0.1", "localhost:1999", "http://localhost:1999"),
        ("::1", "[::1]:1999", "http://127.0.0.1:5173"),
    ],
)
async def test_configuration_accepts_requests_from_this_machine(client, host, origin):
    await require_same_machine(_local_request(client, host, origin))


@pytest.mark.parametrize(
    "overrides",
    [
        {"client": "192.168.1.20"},
        {"host": "evil.example:1999"},
        {"origin": "https://evil.example"},
        {"origin": "null"},
        {"host": ""},
    ],
)
async def test_configuration_rejects_requests_not_from_this_machine(overrides):
    request = _local_request(**overrides)
    assert not is_same_machine_request(request)
    with pytest.raises(PermissionDeniedError, match="only available from this machine"):
        await require_same_machine(request)


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost", "::1"])
def test_server_accepts_loopback_hosts(host):
    validate_server_config(ServerConfig(host=host))


@pytest.mark.parametrize("host", ["0.0.0.0", "::", "192.168.1.20", "example.com"])
def test_server_refuses_to_listen_beyond_this_machine(host):
    with pytest.raises(SystemExit):
        validate_server_config(ServerConfig(host=host))


@pytest.mark.parametrize(
    "server",
    [
        {"root_api_key": "k"},
        {"auth_mode": "api_key"},
        {"auth_mode": "trusted"},
        {"oidc": {}},
        {"ldap": {}},
    ],
)
def test_leftover_login_settings_stop_the_server(tmp_path, server):
    path = tmp_path / "vk.conf"
    path.write_text(json.dumps({"server": server}))
    with pytest.raises(ValueError, match="has no login") as error:
        load_server_config(str(path))
    assert f"server.{next(iter(server))}" in str(error.value)


def test_explicit_dev_mode_still_loads(tmp_path):
    path = tmp_path / "vk.conf"
    path.write_text(json.dumps({"server": {"auth_mode": "dev", "port": 2001}}))
    assert load_server_config(str(path)).port == 2001
