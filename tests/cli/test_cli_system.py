# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""CLI health and status endpoint tests."""

import pytest
from conftest import vk

pytestmark = pytest.mark.cli_remote


class TestSystemHealth:
    def test_health(self):
        r = vk(["health", "-o", "json"])
        assert r["exit_code"] == 0, (
            f"vk health should exit 0, got {r['exit_code']}: {r['stderr'][:300]}"
        )
        data = r["json"]
        assert data is not None, f"health should return JSON, got: {r['stdout'][:200]}"
        assert data["ok"] is True
        assert data["result"]["healthy"] is True
        assert data["result"]["status"] == "ok"


class TestSystemStatus:
    def test_status(self):
        r = vk(["status", "-o", "json"])
        assert r["exit_code"] == 0, (
            f"vk status should exit 0, got {r['exit_code']}: {r['stderr'][:300]}"
        )
        data = r["json"]
        assert data is not None, f"status should return JSON, got stdout: {r['stdout'][:200]}"
        assert data.get("ok") is True, f"Expected ok=true, got {data.get('ok')}"
        assert "result" in data, "'result' field should exist in status response"
