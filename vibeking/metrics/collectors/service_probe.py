# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

from __future__ import annotations

from dataclasses import dataclass
from typing import ClassVar

from vibeking.metrics.core.base import MetricCollector
from vibeking.metrics.datasources.probes import ServiceProbeDataSource

from .base import CollectorConfig, ProbeMetricCollector


@dataclass
class ServiceProbeCollector(ProbeMetricCollector):
    """
    Export the top-level service readiness gauge.

    The value reflects current probe state rather than cumulative activity, so failed refreshes
    downgrade the gauge through the probe base helper.
    """

    DOMAIN_SERVICE: ClassVar[str] = "service"
    # rule: <METRICS_NAMESPACE>_<DOMAIN_SERVICE>_readiness
    # e.g.: vibeking_service_readiness
    SERVICE_READINESS: ClassVar[str] = MetricCollector.metric_name(DOMAIN_SERVICE, "readiness")

    data_source: ServiceProbeDataSource
    config: CollectorConfig = CollectorConfig(timeout_seconds=0.5)

    def read_metric_input(self):
        """Read the latest service readiness from the datasource."""
        return self.data_source.read_probe_state()

    def collect_hook(self, registry, metric_input) -> None:
        """Translate the service readiness snapshot into a validity-labelled 0/1 gauge."""
        state = metric_input
        self.replace_gauge(
            registry,
            self.SERVICE_READINESS,
            1.0 if bool(state.get("service_readiness", False)) else 0.0,
            match_labels={},
            labels={"valid": "1"},
            label_names=("valid",),
        )

    def collect_stale_hook(self, registry, error: Exception) -> None:
        """Mark the service readiness gauge as stale when probe refresh cannot complete."""
        self.replace_gauge(
            registry,
            self.SERVICE_READINESS,
            0.0,
            match_labels={},
            labels={"valid": "0"},
            label_names=("valid",),
        )
