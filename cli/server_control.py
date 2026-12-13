"""Start and stop the local VibeKing server: ``vk start|run|stop|restart|logs``."""

from __future__ import annotations

import argparse
import json
import os
import re
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_PORT = 1999
# The first start after an update reads many library files and can take minutes.
START_WAIT_SECONDS = 180
STOP_WAIT_SECONDS = 60
MAX_LOG_BYTES = 20 * 1024 * 1024
# ``vibeking-server init`` and other subcommands are not the running server.
_SERVER_COMMAND = re.compile(r"(^|[/\s])vibeking-server(\s+--.*)?$")


def _home() -> Path:
    return Path.home() / ".vibeking"


def _log_path() -> Path:
    return _home() / "server.log"


def _server_command() -> str:
    return str(Path(sys.executable).parent / "vibeking-server")


def _port() -> int:
    path = Path(os.environ.get("VIBEKING_CONFIG_FILE") or _home() / "vk.conf").expanduser()
    try:
        return int(json.loads(path.read_text()).get("server", {}).get("port") or DEFAULT_PORT)
    except (OSError, ValueError, TypeError, AttributeError):
        return DEFAULT_PORT


def _url() -> str:
    return f"http://127.0.0.1:{_port()}"


def _is_healthy() -> bool:
    try:
        with urllib.request.urlopen(f"{_url()}/health", timeout=2) as response:
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False


def find_server_pid(ps_output: str | None = None) -> int | None:
    """Return the PID of the running server of this user, if there is one."""
    if ps_output is None:
        ps_output = subprocess.run(
            ["ps", "-x", "-o", "pid=,state=,command="], capture_output=True, text=True, check=False
        ).stdout
    for line in ps_output.splitlines():
        parts = line.split(None, 2)
        if len(parts) < 3 or parts[1].startswith("Z"):
            continue
        command = parts[2].strip()
        if "python" in command.split("vibeking-server")[0].lower() and _SERVER_COMMAND.search(
            command
        ):
            return int(parts[0])
    return None


def _is_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    return True


def _tail(path: Path, lines: int) -> str:
    return "\n".join(path.read_text(errors="replace").splitlines()[-lines:])


def start() -> int:
    pid = find_server_pid()
    if pid:
        print(f"Already running (PID {pid})  {_url()}/studio/home")
        return 0
    log = _log_path()
    log.parent.mkdir(parents=True, exist_ok=True)
    # Keep one older log once the file grows too large.
    if log.exists() and log.stat().st_size > MAX_LOG_BYTES:
        log.replace(log.with_name("server.log.1"))
    with os.fdopen(os.open(log, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600), "ab") as output:
        process = subprocess.Popen(
            [_server_command()],
            stdin=subprocess.DEVNULL,
            stdout=output,
            stderr=output,
            start_new_session=True,
        )
    for _ in range(START_WAIT_SECONDS):
        if process.poll() is not None:
            print("The server did not start. Last log lines:", file=sys.stderr)
            print(_tail(log, 15), file=sys.stderr)
            return 1
        if _is_healthy():
            print(f"Started (PID {process.pid})  {_url()}/studio/home")
            return 0
        time.sleep(1)
    print(f"Still starting after {START_WAIT_SECONDS} seconds. Check: vk logs", file=sys.stderr)
    return 1


def run() -> int:
    pid = find_server_pid()
    if pid:
        print(f"Already running (PID {pid}). Stop it first: vk stop", file=sys.stderr)
        return 1
    command = _server_command()
    os.execv(command, [command])


def stop() -> int:
    pid = find_server_pid()
    if not pid:
        print("Not running")
        return 0
    os.kill(pid, signal.SIGTERM)
    try:
        # A server suspended with Ctrl+Z must wake up before it can exit.
        os.kill(pid, signal.SIGCONT)
    except ProcessLookupError:
        pass
    for _ in range(STOP_WAIT_SECONDS * 2):
        if not _is_alive(pid):
            print("Stopped")
            return 0
        time.sleep(0.5)
    print(f"PID {pid} is still shutting down after {STOP_WAIT_SECONDS} seconds", file=sys.stderr)
    return 1


def restart() -> int:
    return stop() or start()


def logs() -> int:
    log = _log_path()
    if not log.exists():
        print("No log yet. The log is written by: vk start", file=sys.stderr)
        return 1
    os.execvp("tail", ["tail", "-n", "50", "-f", str(log)])


_COMMANDS = {
    "start": (start, "Start the server in the background"),
    "run": (run, "Start the server in this terminal (Ctrl+C stops it)"),
    "stop": (stop, "Stop the server"),
    "restart": (restart, "Stop the server, then start it in the background"),
    "logs": (logs, "Follow the log of the background server (Ctrl+C leaves it)"),
}


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="vk", description="Control the local VibeKing server")
    commands = parser.add_subparsers(dest="command", required=True)
    for name, (_, summary) in _COMMANDS.items():
        commands.add_parser(name, help=summary, description=summary)
    return _COMMANDS[parser.parse_args(argv).command][0]()
