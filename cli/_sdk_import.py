# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
from importlib import import_module


def import_vibeking_sdk():
    try:
        return import_module("vibeking_sdk")
    except ImportError as exc:
        raise ImportError(
            "The HTTP client is missing. Install the project again: uv pip install -e ."
        ) from exc
