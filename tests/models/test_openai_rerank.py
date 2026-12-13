# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Wire contract for the OpenAI-compatible rerank endpoint."""

import json
from unittest.mock import Mock

import pytest
import requests

from vibeking.models.rerank import RerankClient
from vibeking_cli.utils.config.rerank_config import RerankConfig

COMPATIBLE_URL = "https://rerank.example.com/v1/rerank"
DOCUMENTS = ["doc A", "doc B", "doc C"]


@pytest.fixture
def provider_post(monkeypatch):
    post = Mock()
    monkeypatch.setattr("vibeking.models.rerank.openai_rerank.requests.post", post)
    return post


def provider_response(body: dict, status: int = 200) -> requests.Response:
    response = requests.Response()
    response.status_code = status
    response._content = json.dumps(body).encode()
    return response


def test_compatible_rerank_uses_flat_protocol_and_default_request_options(provider_post):
    provider_post.return_value = provider_response(
        {"results": [{"index": 1, "relevance_score": 0.6}, {"index": 0, "relevance_score": 0.8}]}
    )
    reranker = RerankClient.from_config(RerankConfig(api_key="test-key", api_base=COMPATIBLE_URL))
    assert reranker is not None
    assert reranker.rerank_batch("search", DOCUMENTS[:2]) == [0.8, 0.6]
    provider_post.assert_called_once_with(
        url=COMPATIBLE_URL,
        headers={"Authorization": "Bearer test-key", "Content-Type": "application/json"},
        json={"model": "rerank-v3.5", "query": "search", "documents": DOCUMENTS[:2], "top_n": 2},
        timeout=30,
    )


def test_empty_documents_do_not_call_rerank_provider(provider_post):
    reranker = RerankClient.from_config(RerankConfig(api_key="test-key", api_base=COMPATIBLE_URL))
    assert reranker is not None
    assert reranker.rerank_batch("search", []) == []
    provider_post.assert_not_called()


@pytest.mark.parametrize(
    ("url", "status", "body"),
    [
        pytest.param(COMPATIBLE_URL, 200, {}, id="missing-flat-results"),
        pytest.param(
            COMPATIBLE_URL, 200, {"results": [{"relevance_score": 0.9}]}, id="missing-index"
        ),
        pytest.param(
            COMPATIBLE_URL, 200, {"results": [{"index": 3, "relevance_score": 0.9}]}, id="bad-index"
        ),
        pytest.param(
            COMPATIBLE_URL,
            503,
            {"results": [{"index": 0, "relevance_score": 0.9}]},
            id="http-failure",
        ),
    ],
)
def test_invalid_provider_response_signals_vector_score_fallback(provider_post, url, status, body):
    provider_post.return_value = provider_response(body, status)
    reranker = RerankClient.from_config(RerankConfig(api_key="test-key", api_base=url))
    assert reranker is not None
    assert reranker.rerank_batch("search", DOCUMENTS) is None
    provider_post.assert_called_once()
