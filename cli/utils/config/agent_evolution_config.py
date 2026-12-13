# SPDX-License-Identifier: AGPL-3.0
"""Agent Evolution runtime configuration."""

from pydantic import BaseModel

from .runtime_field import RuntimeField


class AgentEvolutionConfig(BaseModel):
    """Agent Evolution switch shared by cluster and account configuration."""

    enabled: bool = RuntimeField(default=False)
