# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Internal transport, registered only when Redis TTL is enabled.

No product logic or Redis access belongs here. The Server supplies identity;
the adapter owns scope discovery, registration, recovery and recycling.
"""

from dataclasses import asdict

from fastapi import APIRouter, Depends, Request

from vibeking.observability.log_safety import short_hash
from vibeking.server.auth import require_same_machine
from vibeking.server.models import Response
from vibeking.server.routers.admin import _get_runtime_config_manager
from vibeking.ttl.adapter import TTLBackfillRequest, TTLRecycleRequest
from vibeking_cli.exceptions import InvalidArgumentError
from vibeking_cli.utils.logger import get_logger

logger = get_logger(__name__)
router = APIRouter(
    prefix="/api/v1/admin/ttl",
    include_in_schema=False,
    dependencies=[Depends(require_same_machine)],
)


@router.get("/configuration")
async def configuration(
    request: Request,
    account_id: str,
):
    """Return one published policy pair, including startup/cluster merging."""
    policies = await _get_runtime_config_manager().resolve_account(
        account_id,
        lambda view: {
            name: config.ttl.model_dump(by_alias=True) if config.ttl else {}
            for name, config in (("cluster", view.cluster), ("account", view.account))
        },
    )
    cluster = {
        "global": "disabled",
        **{name: value for name, value in policies["cluster"].items() if value is not None},
    }
    return Response(status="ok", result={**policies, "settings": {"ttl": cluster}})


@router.get("/initial")
async def initial_state(
    request: Request,
    account_id: str,
):
    """Internal diagnostics use the writer; callers do not connect to Redis."""
    state = await request.app.state.ttl_adapter.read_initial(account_id)
    return Response(status="ok", result=state)


@router.post("/initial")
async def initial(
    body: TTLBackfillRequest,
    request: Request,
):
    if not body.resource_id.strip() or not body.account_id.strip():
        raise InvalidArgumentError("resource_id and account_id are required")
    # Adapter verifies target, current policy, roots and persisted state before
    # accepting. Token deduplication belongs to the adapter; an untagged manual
    # reset still requires confirmation before retry after a lost response.
    await request.app.state.ttl_adapter.register_initial_backfill(body)
    logger.debug(
        "ttl initial request accepted resource_hash=%s account_id=%s mode=%s",
        short_hash(body.resource_id),
        body.account_id,
        "reset" if body.reset else "resume",
    )
    return Response(status="ok")


@router.post("/recycle")
async def recycle(
    body: TTLRecycleRequest,
    request: Request,
):
    if not body.resource_id.strip() or not body.account_id.strip() or body.limit <= 0:
        raise InvalidArgumentError("resource_id, account_id and a positive limit are required")
    result = await request.app.state.ttl_adapter.recycle_due(body)
    return Response(status="ok", result=asdict(result))
