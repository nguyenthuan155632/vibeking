# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

"""Lightweight app serving the real task routes for one fixed identity."""

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from vibeking.server.auth import resolve_identity
from vibeking.server.identity import ResolvedIdentity
from vibeking.server.models import ERROR_CODE_TO_HTTP_STATUS
from vibeking.service.task_store import PersistentTaskStore
from vibeking.service.task_tracker import TaskTracker, set_task_tracker
from vibeking_cli.exceptions import VibeKingError


class _FakeAgfs:
    def __init__(self):
        self.files = {}
        self.dirs = {"/", "/local"}

    def mkdir(self, path: str, mode: str = "755"):
        self.dirs.add(path.rstrip("/") or "/")
        return {"message": "created", "mode": mode}

    def write(self, path: str, data):
        if isinstance(data, str):
            data = data.encode("utf-8")
        self.files[path] = data
        self.dirs.add(path.rsplit("/", 1)[0] or "/")
        return "OK"

    def read(self, path: str, offset: int = 0, size: int = -1, stream: bool = False):
        del stream
        if path not in self.files:
            raise FileNotFoundError(path)
        data = self.files[path]
        return data[offset : offset + size] if size >= 0 else data[offset:]

    def ls(self, path: str = "/"):
        prefix = path.rstrip("/") or "/"
        if prefix not in self.dirs:
            return []
        return [
            {"name": file_path[len(prefix) + 1 :], "path": file_path, "is_dir": False}
            for file_path in self.files
            if file_path.startswith(prefix + "/") and "/" not in file_path[len(prefix) + 1 :]
        ]

    def rm(self, path: str, recursive: bool = False, force: bool = True):
        self.files.pop(path, None)
        return {"message": "deleted"}


def _set_fake_task_tracker():
    set_task_tracker(TaskTracker(store=PersistentTaskStore(_FakeAgfs())))


def _build_task_http_test_app(identity: ResolvedIdentity) -> FastAPI:
    """Build a lightweight app that mounts the real task router."""
    from vibeking.server.routers import tasks as tasks_router

    app = FastAPI()
    app.dependency_overrides[resolve_identity] = lambda: identity
    app.include_router(tasks_router.router)

    @app.exception_handler(VibeKingError)
    async def handle_error(_request, exc):
        return JSONResponse(
            status_code=ERROR_CODE_TO_HTTP_STATUS[exc.code],
            content={"status": "error", "error": {"code": exc.code, "message": exc.message}},
        )

    return app
