# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0
"""Tests for LiteLLM thinking parameter scoping."""

from vibeking.models.vlm.backends.litellm_vlm import LiteLLMVLMProvider


class TestLiteLLMThinkingParam:
    """Test that enable_thinking is scoped per provider."""

    def _make_provider(self, model: str, **extra_config) -> LiteLLMVLMProvider:
        config = {"model": model, "provider": "litellm", **extra_config}
        return LiteLLMVLMProvider(config)

    def test_litellm_anthropic_no_thinking_field(self):
        """Anthropic model should NOT have enable_thinking in extra_body."""
        vlm = self._make_provider("claude-3-opus")
        model = vlm._resolve_model("claude-3-opus")
        messages = [{"role": "user", "content": "hello"}]

        kwargs = vlm._build_kwargs(model, messages, thinking=False)

        extra_body = kwargs.get("extra_body", {})
        assert "enable_thinking" not in extra_body

    def test_litellm_ollama_no_thinking_field(self):
        """Ollama model should NOT have enable_thinking in extra_body."""
        vlm = self._make_provider("ollama/llama3")
        model = vlm._resolve_model("ollama/llama3")
        messages = [{"role": "user", "content": "hello"}]

        kwargs = vlm._build_kwargs(model, messages, thinking=True)

        extra_body = kwargs.get("extra_body", {})
        assert "enable_thinking" not in extra_body

