# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from pydantic import ValidationError

from vibeking.pyagfs import AGFSNotFoundError
from vibeking.server.config import AgentEvolutionConfig, ServerConfig, UserConfig
from vibeking.server.identity import RequestContext, Role
from vibeking.service.core import VibeKingService
from vibeking.service.session_service import SessionService
from vibeking.session import Session
from vibeking_cli.session.user_id import UserIdentifier


class _FakeAGFS:
    def __init__(self):
        self.files: dict[str, bytes] = {}

    def read(self, path, ctx=None):
        del ctx
        if path not in self.files:
            raise AGFSNotFoundError(path)
        return self.files[path]

    def write(self, path, data, ctx=None):
        del ctx
        self.files[path] = bytes(data)
        return path

    def mv(self, old_path, new_path, ctx=None):
        del ctx
        self.files[new_path] = self.files.pop(old_path)
        return {}

    def ensure_parent_dirs(self, path, ctx=None):
        del path
        del ctx
        return {}

    def rm(self, path, ctx=None):
        del ctx
        self.files.pop(path, None)
        return {}

    async def pathlock_acquire_batch_async(self, *args):
        return {"lease_ref": "test-lease"}

    def pathlock_release(self, ctx, lease):
        del ctx
        del lease


class _FakeRuntimeConfig:
    def __init__(self):
        self.values = {}

    async def get_account(self, account_id: str, field: str):
        return self.values.get((account_id, field))


@pytest.fixture
def fake_vibe_fs():
    return SimpleNamespace(agfs=_FakeAGFS())


async def test_server_agent_evolution_updates_initialized_runtime_baseline():
    from vibeking.config.binding import manager_over_source
    from vibeking.config.source import MemoryConfigSource
    from vibeking_cli.utils.config import set_vibeking_config
    from vibeking_cli.utils.config.vibe_king_config import (
        VibeKingConfig,
        VibeKingConfigSingleton,
    )

    base = VibeKingConfig.from_dict({})
    set_vibeking_config(base)
    manager = manager_over_source(MemoryConfigSource(), base_config=base)
    await manager.initialize()
    service = object.__new__(VibeKingService)
    service._config = base
    service._runtime_config_manager = manager
    service._session_service = SessionService()
    enabled = ServerConfig.model_validate({"agent_evolution": {"enabled": True}})
    service.set_agent_evolution_config(enabled.agent_evolution)
    try:
        assert (await manager.get_account("default", "agent_evolution")).enabled is False
        assert await service.sessions.get_agent_evolution_enabled("default") is True
        await service.apply_agent_evolution_config()
        assert (await manager.get_account("default", "agent_evolution")).enabled is True
    finally:
        VibeKingConfigSingleton.reset_instance()


def test_server_default_memory_policy_is_configured_on_session_service(fake_vibe_fs, monkeypatch):
    monkeypatch.setattr(
        "vibeking.service.session_service.get_default_registry",
        lambda: SimpleNamespace(list_names=lambda **_: ["profile"]),
    )
    sessions = SessionService(vibe_fs=fake_vibe_fs)
    config = ServerConfig(
        user_config_defaults=UserConfig(memory_policy={"memory_types": ["profile"]})
    )

    sessions.set_default_user_memory_policy(config.user_config_defaults.memory_policy)

    assert sessions._default_user_memory_policy == {
        "self": {"enabled": True},
        "peer": {"enabled": True},
        "memory_types": ["profile"],
        "working_memory": {"enabled": False},
    }


async def test_auto_commit_defaults_apply_to_new_sessions(fake_vibe_fs, monkeypatch):
    with pytest.raises(ValidationError, match="must be 0 or at least 300"):
        ServerConfig(user_config_defaults={"auto_commit_policy": {"idle_timeout_seconds": 299}})
    sessions = SessionService(vibe_fs=fake_vibe_fs)
    config = ServerConfig(
        user_config_defaults={"auto_commit_policy": {"idle_timeout_seconds": 300}}
    )
    sessions.set_default_user_auto_commit_policy(config.user_config_defaults.auto_commit_policy)
    expected = config.user_config_defaults.auto_commit_policy

    session = SimpleNamespace(
        meta=SimpleNamespace(auto_commit_policy=None),
        exists=AsyncMock(return_value=False),
        ensure_exists=AsyncMock(),
        load=AsyncMock(),
    )
    monkeypatch.setattr(sessions, "session", lambda *_args, **_kwargs: session)
    ctx = RequestContext(user=UserIdentifier.the_default_user(), role=Role.ROOT)

    await sessions.create(ctx, "created")
    assert session.meta.auto_commit_policy == expected

    session.meta.auto_commit_policy = None
    await sessions.get("auto-created", ctx, auto_create=True)
    assert session.meta.auto_commit_policy == expected


async def test_existing_session_observes_updated_account_value(fake_vibe_fs):
    runtime_config = _FakeRuntimeConfig()
    service = SessionService(vibe_fs=fake_vibe_fs)
    service.set_agent_evolution_config(AgentEvolutionConfig(enabled=False))
    service.set_runtime_config_manager(runtime_config)
    session = service.session(
        RequestContext(user=UserIdentifier.the_default_user(), role=Role.ROOT)
    )

    runtime_config.values[("default", "agent_evolution")] = SimpleNamespace(enabled=True)

    assert await session._agent_evolution_enabled_provider() is True


def test_session_positional_usage_reporter_remains_compatible():
    reporter = object()

    session = Session(
        object(),
        None,
        None,
        None,
        None,
        "session-id",
        None,
        8000,
        None,
        True,
        reporter,
    )

    assert session._usage_reporter is reporter
    assert session._agent_evolution_enabled_provider is None


def test_deprecated_user_agent_evolution_config_is_not_persisted():
    config = UserConfig.model_validate({"agent_evolution": {"enabled": True}})

    assert config.agent_evolution.enabled is True
    assert "agent_evolution" not in config.model_dump(exclude_none=True)
