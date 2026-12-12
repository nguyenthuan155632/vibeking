# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Request identity for a server that only its own machine can reach.

There is no login: the server refuses to bind to a network address, and every
caller is the local owner. The optional account and user headers only choose
which namespace a request works in.
"""

import ipaddress
from typing import Optional
from urllib.parse import urlsplit

from fastapi import Depends, Header, HTTPException, Query, Request

from vibeking.core.peer_id import normalize_peer_id
from vibeking.server.identity import RequestContext, ResolvedIdentity, Role
from vibeking.server.upload_token_store import (
    ConsumedUploadToken,
    UploadTokenError,
    download_token_store,
    upload_token_store,
)
from vibeking.telemetry.span_models import update_root_span_identity
from vibeking_cli.exceptions import InvalidArgumentError, PermissionDeniedError
from vibeking_cli.session.user_id import UserIdentifier


def extract_api_key(x_api_key: Optional[str], authorization: Optional[str]) -> Optional[str]:
    """Return the credential a caller attached for connectors to use on its behalf."""
    if isinstance(x_api_key, str) and x_api_key:
        return x_api_key
    if isinstance(authorization, str) and authorization.startswith("Bearer "):
        return authorization[7:]
    return None


def _normalize_header_value(value: Optional[str]) -> Optional[str]:
    if isinstance(value, str):
        normalized = value.strip()
        return normalized or None
    return None


def normalize_actor_peer_header(value: Optional[str]) -> Optional[str]:
    normalized = _normalize_header_value(value)
    if normalized and ("/" in normalized or "\\" in normalized):
        raise InvalidArgumentError("actor_peer_id must not contain path separators.")
    try:
        return normalize_peer_id(normalized)
    except ValueError as exc:
        raise InvalidArgumentError(str(exc)) from exc


def build_request_context(
    request: Request,
    identity: ResolvedIdentity,
    *,
    actor_peer_id: Optional[str] = None,
    api_key: Optional[str] = None,
) -> RequestContext:
    ctx = RequestContext(
        user=UserIdentifier(identity.account_id, identity.user_id),
        role=identity.role,
        actor_peer_id=actor_peer_id,
        api_key=api_key,
    )
    update_root_span_identity(
        request_state=request.state,
        account_id=identity.account_id,
        user_id=identity.user_id,
    )
    return ctx


async def resolve_identity(
    x_vibeking_account: Optional[str] = Header(None, alias="X-VibeKing-Account"),
    x_vibeking_user: Optional[str] = Header(None, alias="X-VibeKing-User"),
) -> ResolvedIdentity:
    """Return the local owner, in the namespace the headers select."""
    return ResolvedIdentity(
        role=Role.ROOT,
        account_id=_normalize_header_value(x_vibeking_account) or "default",
        user_id=_normalize_header_value(x_vibeking_user) or "default",
    )


async def get_request_context(
    request: Request,
    identity: ResolvedIdentity = Depends(resolve_identity),
    x_vibeking_actor_peer: Optional[str] = Header(None, alias="X-VibeKing-Actor-Peer"),
    x_api_key: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
) -> RequestContext:
    """Convert ResolvedIdentity to RequestContext."""
    return build_request_context(
        request,
        identity,
        actor_peer_id=normalize_actor_peer_header(x_vibeking_actor_peer),
        api_key=extract_api_key(x_api_key, authorization),
    )


async def get_session_request_context(
    request: Request,
    identity: ResolvedIdentity = Depends(resolve_identity),
    x_api_key: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
) -> RequestContext:
    """Build a Session context without accepting an actor peer view."""
    return build_request_context(
        request, identity, api_key=extract_api_key(x_api_key, authorization)
    )


def _context_from_signed_token(request: Request, consumed: ConsumedUploadToken) -> RequestContext:
    """Rebuild the context bound to a consumed upload or download token.

    The token works for anyone holding the link, so it carries USER authority.
    """
    try:
        identity = ResolvedIdentity(
            role=Role.USER, account_id=consumed.account_id, user_id=consumed.user_id
        )
        # The actor peer was bound when the token was issued; this request's
        # headers cannot change it.
        return build_request_context(
            request, identity, actor_peer_id=consumed.actor_peer_id or None
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"invalid identity in token: {exc}") from exc


async def get_upload_request_context(
    request: Request,
    token: Optional[str] = Query(None),
    ctx: RequestContext = Depends(get_request_context),
) -> RequestContext:
    """Context for the ``temp_upload`` route, from a single-use ``?token=`` when present.

    The consumed token is stashed on ``request.state.signed_upload`` so the
    handler can finish ingestion with the parameters it was issued for.
    """
    if not token:
        return ctx
    try:
        consumed = upload_token_store.consume(token)
    except UploadTokenError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    request.state.signed_upload = consumed
    return _context_from_signed_token(request, consumed)


async def get_download_request_context(
    request: Request,
    token: Optional[str] = Query(None),
    ctx: RequestContext = Depends(get_request_context),
) -> RequestContext:
    """Context for ``GET /content/download``, from a single-use ``?token=`` when present.

    A download token is bound to one URI, which is stashed on
    ``request.state.signed_download_uri``; the handler serves only that URI.
    """
    if not token:
        return ctx
    try:
        consumed = download_token_store.consume(token)
    except UploadTokenError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    request.state.signed_download_uri = consumed.uri
    return _context_from_signed_token(request, consumed)


def is_loopback_host(host: Optional[str]) -> bool:
    if not host:
        return False
    host = host.strip("[]").lower()
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def is_same_machine_request(request: Request) -> bool:
    """True when the caller, the addressed host and the page origin are all loopback.

    The Host and Origin checks keep a web page opened in the local browser (CORS is
    open by default) and DNS rebinding from reaching the routes this guards.
    """
    client = getattr(request, "client", None)
    if client is None or not is_loopback_host(client.host):
        return False
    if not is_loopback_host(urlsplit(f"//{request.headers.get('host', '')}").hostname):
        return False
    origin = request.headers.get("origin")
    if origin is not None and not is_loopback_host(urlsplit(origin).hostname):
        return False
    return True


async def require_same_machine(request: Request) -> None:
    """Dependency guarding routes that read or change the server's own configuration."""
    if not is_same_machine_request(request):
        raise PermissionDeniedError("Server configuration is only available from this machine.")
