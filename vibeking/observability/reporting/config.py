"""Reporting settings from the server configuration loaded from vk.conf."""

from __future__ import annotations

from copy import deepcopy


def load_configuration(settings) -> dict:
    """Return an isolated snapshot of the reporting sections in vk.conf."""
    return {
        "telemetry": deepcopy(settings.telemetry),
        "file_log": deepcopy(settings.file_log),
    }
