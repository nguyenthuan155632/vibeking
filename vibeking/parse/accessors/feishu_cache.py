# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Token cache interface used by lark-oapi.

Importing ``lark_oapi`` loads thousands of modules, which can take most of the
server's start time. This copy of its small cache interface lets the server load
the library only when a Feishu document is imported.
"""

from abc import ABC, abstractmethod


class ICache(ABC):
    @abstractmethod
    def get(self, key: str) -> str: ...

    @abstractmethod
    def set(self, key: str, value: str, expire: int) -> None:
        """Store ``value`` until ``expire``, a Unix timestamp in seconds."""
