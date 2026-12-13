# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""
OpenAI-compatible Rerank API Client.

Supports third-party rerank services that follow the Cohere/OpenAI rerank
request shape, configured with api_key + api_base.
"""

# For logging, use Python's built-in logging
from typing import Dict, List, Optional

import requests

from vibeking.models.rerank.base import RerankBase
from vibeking_cli.utils import get_logger

logger = get_logger(__name__)

class OpenAIRerankClient(RerankBase):
    """
    OpenAI-compatible rerank API client using Bearer token auth.
    """

    def __init__(
        self,
        api_key: str,
        api_base: str,
        model_name: str,
        extra_headers: Optional[Dict[str, str]] = None,
        timeout: float = 30.0,
    ) -> None:
        """
        Initialize OpenAI-compatible rerank client.

        Args:
            api_key: Bearer token for authentication
            api_base: Full endpoint URL for the rerank API
            model_name: Model name to use for reranking
            extra_headers: Optional extra headers for API requests
            timeout: HTTP request timeout in seconds. Defaults to 30. Increase for
                local LLM servers that incur model cold-start latency on the first call.
        """
        super().__init__()
        self.api_key = api_key
        self.api_base = api_base
        self.model_name = model_name
        self.extra_headers = extra_headers or {}
        self.timeout = timeout
        self.provider = "openai"

    def _build_request_body(self, query: str, documents: List[str]) -> dict:
        """Build the flat Cohere/OpenAI-style rerank request body."""
        return {
            "model": self.model_name,
            "query": query,
            "documents": documents,
            # Required by some OpenAI-compatible providers (e.g. Scaleway);
            # matches CohereRerankClient and is harmless elsewhere.
            "top_n": len(documents),
        }

    def _extract_results(self, response_json: dict) -> Optional[List[dict]]:
        """Extract the top-level results list from an API response."""
        return response_json.get("results")

    def rerank_batch(self, query: str, documents: List[str]) -> Optional[List[float]]:
        """
        Batch rerank documents against a query.

        Args:
            query: Query text
            documents: List of document texts to rank

        Returns:
            List of rerank scores for each document (same order as input),
            or None when rerank fails and the caller should fall back
        """
        if not documents:
            return []

        req_body = self._build_request_body(query, documents)

        try:
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            }
            if self.extra_headers:
                headers.update(self.extra_headers)

            response = requests.post(
                url=self.api_base,
                headers=headers,
                json=req_body,
                timeout=self.timeout,
            )
            response.raise_for_status()
            result = response.json()

            # Update token usage tracking (estimate, OpenAI rerank doesn't provide token info)
            self._extract_and_update_token_usage(result, query, documents)

            results = self._extract_results(result)
            if not results:
                logger.info(
                    "rerank results missing; using vector scores degraded=true",
                    extra={"degraded": True},
                )
                return None

            # Results may be sparse or out of order. Missing documents keep a
            # zero score while returned scores map back to their input indexes.
            # Both "relevance_score" (singular) and "relevance_scores" (plural)
            # are accepted.
            scores = [0.0] * len(documents)
            for item in results:
                idx = item.get("index")
                if idx is None or not (0 <= idx < len(documents)):
                    logger.info(
                        "rerank index invalid; using vector scores degraded=true",
                        extra={"degraded": True},
                    )
                    return None
                scores[idx] = item.get("relevance_score", item.get("relevance_scores", 0.0))

            if len(results) != len(documents):
                logger.info(
                    "rerank result count mismatch; using zero scores for missing items total=%d returned=%d degraded=true",
                    len(documents),
                    len(results),
                    extra={"total": len(documents), "degraded": True},
                )

            logger.debug(
                "rerank completed total=%d", len(documents), extra={"total": len(documents)}
            )
            return scores

        except Exception as e:
            logger.info(
                "rerank failed; using vector scores error_type=%s degraded=true",
                type(e).__name__,
                extra={"error_type": type(e).__name__, "degraded": True},
            )
            return None

    @classmethod
    def from_config(cls, config) -> Optional["OpenAIRerankClient"]:
        """
        Create OpenAIRerankClient from RerankConfig.

        Args:
            config: RerankConfig instance with provider='openai'

        Returns:
            OpenAIRerankClient instance or None if config is not available
        """
        if not config or not config.is_available():
            return None
        return cls(
            api_key=config.api_key,
            api_base=config.api_base,
            model_name=config.model or config.model_name,
            extra_headers=config.extra_headers,
            timeout=config.timeout,
        )
