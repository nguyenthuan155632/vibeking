"""Expiry retries and executor credentials for saved Compile configurations."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from vibeking.crypto.encryptor import FileEncryptor
from vibeking.crypto.providers import LocalFileProvider
from vibeking.scheduling.expiry import CallbackRequest, CallbackStatus, ItemIdentity
from vibeking.server.identity import RequestContext, Role
from vibeking.service.compile_scheduler import CompileScheduler, _ExpiryHandler
from vibeking_cli.exceptions import NotFoundError
from vibeking_cli.session.user_id import UserIdentifier

COMPILE_NAME = "daily-Wiki_1"
ACCOUNT = "account"
OWNER = "creator"


@pytest.mark.parametrize(
    ("compile_name", "exists", "lookup_error", "submission_error", "expected", "reason"),
    [
        ("../state", True, None, None, CallbackStatus.COMPLETED, "not_found"),
        (COMPILE_NAME, False, None, None, CallbackStatus.COMPLETED, "not_found"),
        (
            COMPILE_NAME,
            True,
            OSError("storage unavailable"),
            None,
            CallbackStatus.RETRY,
            "trigger_failed",
        ),
        (COMPILE_NAME, True, None, NotFoundError("source"), CallbackStatus.RETRY, "trigger_failed"),
        (COMPILE_NAME, True, None, None, CallbackStatus.COMPLETED, "submitted"),
    ],
)
async def test_callback_retries_submission_failures(
    compile_name, exists, lookup_error, submission_error, expected, reason
):
    get_config = AsyncMock(return_value={} if exists else None, side_effect=lookup_error)
    lifecycle = SimpleNamespace(get_config=get_config)
    scheduler = SimpleNamespace(
        _compile=SimpleNamespace(_require_lifecycle=lambda: lifecycle),
        trigger_if_due=AsyncMock(return_value="submitted", side_effect=submission_error),
    )
    result = await _ExpiryHandler(scheduler).handle(
        CallbackRequest(ItemIdentity("compile_target", ACCOUNT, OWNER, compile_name))
    )
    assert (result.status, result.reason) == (expected, reason)
    if compile_name == COMPILE_NAME:
        get_config.assert_awaited_once_with(ACCOUNT, OWNER, COMPILE_NAME)
    else:
        get_config.assert_not_awaited()
    if reason == "not_found" or lookup_error:
        scheduler.trigger_if_due.assert_not_awaited()
    else:
        scheduler.trigger_if_due.assert_awaited_once_with(ACCOUNT, OWNER, COMPILE_NAME)


async def test_scheduled_credential_keeps_the_saved_identity():
    scheduler = CompileScheduler(None, None)
    scheduler.credential_encryptor = FileEncryptor(LocalFileProvider(root_key="ab" * 32))
    caller = RequestContext(user=UserIdentifier(ACCOUNT, OWNER), role=Role.USER, api_key="test-key")
    credential = await scheduler.save_credential(caller)
    executor = {
        "account_id": ACCOUNT,
        "user_id": OWNER,
        "role": Role.USER,
        "group_ids": [],
    }
    record = {"execution_context": {"executor": executor, "credential": credential}}

    ctx, _ = await scheduler._executor(record)
    assert ctx.user == caller.user and ctx.role == Role.USER
    assert ctx.api_key == "test-key" and not ctx.bypass_acl
