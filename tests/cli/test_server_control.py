import json

import pytest

from vibeking_cli import server_control


@pytest.mark.parametrize(
    "command",
    [
        "/w/.venv/bin/python /w/.venv/bin/vibeking-server",
        "/w/.venv/bin/python .venv/bin/vibeking-server --port 1999",
        "/opt/Python.framework/Python /w/.venv/bin/vibeking-server",
    ],
)
def test_finds_the_running_server(command):
    assert server_control.find_server_pid(f"   12 S  zsh\n  345 S+ {command}\n") == 345


@pytest.mark.parametrize(
    "line",
    [
        "345 S /w/.venv/bin/python /w/.venv/bin/vibeking-server init",
        "345 S tail -f /w/vibeking-server",
        "345 Z /w/.venv/bin/python /w/.venv/bin/vibeking-server",
        "345 S /w/.venv/bin/python /w/.venv/bin/vk find vibeking-server.md",
    ],
)
def test_ignores_other_processes(line):
    assert server_control.find_server_pid(line) is None


def test_port_comes_from_the_config_file(tmp_path, monkeypatch):
    config = tmp_path / "vk.conf"
    monkeypatch.setenv("VIBEKING_CONFIG_FILE", str(config))
    assert server_control._port() == 1999
    config.write_text(json.dumps({"server": {"port": 2048}}))
    assert server_control._port() == 2048


def test_start_does_nothing_when_already_running(monkeypatch, capsys):
    monkeypatch.setattr(server_control, "find_server_pid", lambda: 7)
    assert server_control.main(["start"]) == 0
    assert "Already running (PID 7)" in capsys.readouterr().out


def test_stop_without_a_server(monkeypatch, capsys):
    monkeypatch.setattr(server_control, "find_server_pid", lambda: None)
    assert server_control.main(["stop"]) == 0
    assert "Not running" in capsys.readouterr().out
