# SPDX-License-Identifier: AGPL-3.0
"""Memory telemetry backend."""

from vibeking.telemetry.operation import OperationTelemetry


class MemoryOperationTelemetry(OperationTelemetry):
    """In-process operation telemetry collector."""


__all__ = ["MemoryOperationTelemetry"]
