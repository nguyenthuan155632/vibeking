# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: Apache-2.0

import asyncio
import os
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from vibeking.server.identity import RequestContext, Role
from vibeking.session.memory.utils.language import (
    _detect_language_from_text,
    _language_from_locale_value,
    _language_from_timezone_value,
    _resolve_system_fallback_language,
    resolve_output_language,
    resolve_output_language_from_conversation,
)
from vibeking_cli.session.user_id import UserIdentifier
from vibeking_cli.utils.config.parser_config import SemanticConfig


class _TestVLMResolver:
    def __init__(self, vlm):
        self._vlm = vlm

    async def get_vlm(self, account_id):
        del account_id
        return self._vlm


class TestLanguageDetection:
    """Language detection tests."""

    def test_han_only_text_counts_as_japanese(self):
        text = "\u660e\u65e5\u4f1a\u8b70\u4e88\u5b9a\u78ba\u8a8d"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "ja"

    def test_detect_language_english_fallback(self):
        text = "This is an English document for testing language detection"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "en"

    def test_detect_language_japanese(self):
        text = "これは\u65e5\u672c\u8a9eのドキュメントです"
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ja"

    def test_detect_language_kanji_heavy_japanese(self):
        text = "\u660e\u65e5は\u4f1a\u8b70です"
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ja"

    def test_japanese_text_ignores_non_japanese_system_fallback(self):
        text = "\u660e\u65e5は\u4f1a\u8b70です"
        language = _detect_language_from_text(text, fallback_language="ko")
        assert language == "ja"

    def test_strong_japanese_text_can_override_system_fallback(self):
        text = (
            "\u4eca\u65e5は\u65b0しい\u6a5f\u80fdの\u8a2d\u8a08を\u9032めます\u3002\u660e\u65e5の\u4f1a\u8b70で\u65b9\u91ddを\u78ba\u8a8dします\u3002"
            "そのあとで\u5b9f\u88c5とテストをまとめます\u3002"
        )
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ja"

    def test_han_text_with_single_kana_counts_as_japanese(self):
        text = "\u6771\u4eac\u672c\u793eの\u4f1a\u8b70\u5ba4"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "ja"

    def test_detect_language_korean(self):
        text = "이것은 한국어 문서입니다"
        language = _detect_language_from_text(text, fallback_language="ko")
        assert language == "ko"

    def test_strong_korean_text_can_override_system_fallback(self):
        text = "이것은 한국어로 작성된 긴 문서입니다 사용자의 선호와 프로젝트 내용을 기록합니다"
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ko"

    def test_detect_language_russian(self):
        text = "Это русский документ"
        language = _detect_language_from_text(text, fallback_language="ru")
        assert language == "ru"

    def test_strong_russian_text_can_override_system_fallback(self):
        text = "Это русский документ для проверки памяти пользователя и настроек проекта"
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ru"

    def test_detect_language_arabic(self):
        text = "هذا مستند باللغة العربية"
        language = _detect_language_from_text(text, fallback_language="ar")
        assert language == "ar"

    def test_strong_arabic_text_can_override_system_fallback(self):
        text = "هذا مستند عربي طويل لتسجيل تفضيلات المستخدم ومعلومات المشروع"
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "ar"

    def test_detect_language_empty_text(self):
        text = ""
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "en"

    def test_detect_language_mixed_kanji_english(self):
        text = "\u6771\u4eac mixed \u4f1a\u8b70\u8cc7\u6599"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "ja"

    def test_detect_language_kanji_with_single_korean_char(self):
        text = "\u8a18\u61b6\u62bd\u51fa\u8981\u4ef6\u78ba\u8a8d\u3001\u7d99\u7d9a\u6700\u9069\u5316\u3002한"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "ja"

    def test_detect_language_kanji_with_single_cyrillic_char(self):
        text = "\u8a18\u61b6\u62bd\u51fa\u8981\u4ef6\u78ba\u8a8d\u3001\u7d99\u7d9a\u6700\u9069\u5316\u3002Д"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "ja"

    def test_detect_language_english_with_single_korean_char(self):
        text = "Please optimize memory extraction 한"
        language = _detect_language_from_text(text, fallback_language="en")
        assert language == "en"

    def test_detect_language_italian(self):
        text = "Questo documento descrive le preferenze dell utente e il progetto da completare."
        language = _detect_language_from_text(text, fallback_language="it")
        assert language == "it"

    def test_strong_italian_text_can_override_system_fallback(self):
        text = (
            "Questo documento descrive le preferenze dell utente e il progetto da completare. "
            "Il contenuto include le decisioni, le attività, la priorità e una nota finale."
        )
        language = _detect_language_from_text(text, fallback_language="ja")
        assert language == "it"

    @pytest.mark.parametrize(
        "text,expected",
        [
            ("project document user data model profile", "en"),
            ("Ce document décrit les préférences de l utilisateur et le projet à terminer.", "fr"),
            (
                "Este documento describe las preferencias del usuario y el proyecto para completar.",
                "es",
            ),
            ("Dieses Dokument beschreibt die Präferenzen der Benutzer und das Projekt.", "de"),
            (
                "Este documento descreve as preferências do usuário e o projeto para completar.",
                "pt",
            ),
        ],
    )
    def test_detect_latin_language_conservatively(self, text, expected):
        language = _detect_language_from_text(text, fallback_language=expected)
        assert language == expected


class TestOverviewGenerationFlow:
    """Directory overview generation flow tests."""

    @pytest.mark.asyncio
    @pytest.mark.parametrize(
        "description,override,expected_language",
        [
            ("", "", "en"),
            (
                "これはタスクの\u72b6\u614bを\u7167\u4f1aして\u5b9f\u884c\u6642\u9593を\u96c6\u8a08するクライアントコードです\u3002",
                "",
                "ja",
            ),
            (
                "Este documento descreve as preferências do usuário e o projeto para completar. "
                "Ele reúne informações importantes sobre funcionalidades e configuração.",
                "",
                "pt",
            ),
            ("", "ja", "ja"),
        ],
    )
    async def test_import_paths_do_not_set_overview_language(
        self, description, override, expected_language
    ):
        from vibeking.storage.queuefs.semantic_processor import SemanticProcessor

        imports = [f'"github.com/example/module{index}"' for index in range(6)]
        skeleton = "package client\nimport (\n" + "\n".join(imports) + "\n)\nfunc NewClient()"
        config = MagicMock()
        config.output_language_override = override
        config.semantic = SemanticConfig()
        config.vlm.get_completion_async = AsyncMock(return_value="# client\nClient overview.")

        with (
            patch(
                "vibeking.storage.queuefs.semantic_processor.get_vibeking_config",
                return_value=config,
            ),
            patch(
                "vibeking.storage.queuefs.semantic_processor.get_vibe_fs",
                return_value=MagicMock(read_file=AsyncMock(side_effect=FileNotFoundError)),
            ),
        ):
            await SemanticProcessor(
                vlm_resolver=_TestVLMResolver(config.vlm)
            )._generate_directory_semantics(
                "vibe://resources/example/client",
                [{"name": "client.go", "summary": description + "\n" + skeleton}],
                [],
                total_entries=1,
                ctx=RequestContext(user=UserIdentifier("test", "user"), role=Role.USER),
            )

        prompt = config.vlm.get_completion_async.call_args.args[0]
        assert f"Output Language: {expected_language}" in prompt
        assert all(path.strip('"') in prompt for path in imports)


class LanguageAwareMockVLM:
    """Mock VLM that answers in the language named by the prompt's Output Language line."""

    def __init__(self):
        self.is_available = MagicMock(return_value=True)
        self.prompts_received = []
        self.language_responses = {
            "en": "English summary: This is a test function",
            "ja": "\u65e5\u672c\u8a9e\u8981\u7d04\uff1aこれはテスト\u95a2\u6570です",
            "ko": "한국어 요약: 이것은 테스트 함수입니다",
            "ru": "Резюме на русском: это тестовая функция",
            "ar": "ملخص عربي: هذه وظيفة اختبار",
        }

    async def get_completion_async(self, prompt: str) -> str:
        self.prompts_received.append(prompt)
        for lang, response in self.language_responses.items():
            if f"Output Language: {lang}" in prompt:
                return response
        return self.language_responses["en"]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("file_name", "content", "locale", "expected_language"),
    [
        pytest.param(
            "readme.md",
            "これは\u8981\u7d04が\u5fc5\u8981な\u65e5\u672c\u8a9eの\u6280\u8853\u8aac\u660eです\u3002",
            "en_US.UTF-8",
            "ja",
            id="japanese-document",
        ),
        pytest.param(
            "readme.md",
            "This is a technical document describing how the system works.",
            "ja_JP.UTF-8",
            "en",
            id="english-document",
        ),
        pytest.param(
            "broken.py",
            "Это русский документ для проверки памяти пользователя и настроек проекта",
            "en_US.UTF-8",
            "ru",
            id="russian-code-summary-fallback",
        ),
        pytest.param(
            "broken.py",
            "هذا مستند عربي طويل لتسجيل تفضيلات المستخدم ومعلومات المشروع",
            "en_US.UTF-8",
            "ar",
            id="arabic-code-summary-fallback",
        ),
    ],
)
async def test_text_summary_passes_detected_content_language_to_model(
    monkeypatch, file_name, content, locale, expected_language
):
    from vibeking.storage.queuefs import semantic_processor

    monkeypatch.setenv("LC_ALL", locale)
    monkeypatch.setattr(semantic_processor, "get_vibe_fs", lambda: None)
    config = MagicMock(output_language_override="")
    config.semantic.max_file_content_chars = 10000
    monkeypatch.setattr(semantic_processor, "get_vibeking_config", lambda: config)
    vlm = MagicMock()
    vlm.is_available.return_value = True
    vlm.get_completion_async = AsyncMock(return_value="  generated summary  ")
    processor = semantic_processor.SemanticProcessor(vlm_resolver=_TestVLMResolver(vlm))

    result = await processor._generate_text_summary(
        "vibe://resources/" + file_name,
        file_name,
        asyncio.Semaphore(1),
        file_content=content.encode(),
    )

    assert result == {"name": file_name, "summary": "generated summary"}
    assert vlm.get_completion_async.await_count == 1
    prompt = vlm.get_completion_async.await_args.args[0]
    assert content in prompt
    assert f"Output Language: {expected_language}" in prompt


class TestOutputLanguageOverride:
    """Config-level `output_language_override` bypasses content-based detection."""

    def _make_config(self, override: str = "", fallback: str = "en"):
        config = MagicMock()
        config.output_language_override = override
        config.language_fallback = fallback
        return config

    def test_override_unset_detects_from_content(self):
        config = self._make_config(override="")
        with patch.dict(os.environ, {"LC_ALL": "ja_JP.UTF-8"}):
            result = resolve_output_language(
                "これは\u65e5\u672c\u8a9eのテキストです", config=config
            )
        assert result == "ja"

    def test_override_unset_uses_english_for_latin_text(self):
        config = self._make_config(override="", fallback="en")
        result = resolve_output_language(
            "Plain English text with no special scripts", config=config
        )
        assert result == "en"

    async def test_override_set_bypasses_detection(self, monkeypatch):
        from vibeking.config.binding import manager_over_source
        from vibeking.config.source import MemoryConfigSource
        from vibeking.server.identity import RequestContext, Role
        from vibeking.storage.queuefs.semantic_processor import SemanticProcessor
        from vibeking_cli.session.user_id import UserIdentifier
        from vibeking_cli.utils.config.vibeking_config import VibeKingConfig

        cluster = VibeKingConfig.from_dict({"output_language_override": "en"})
        monkeypatch.setattr("vibeking.config.binding.get_vibeking_config", lambda: cluster)
        monkeypatch.setattr(
            "vibeking.storage.queuefs.semantic_processor.get_vibeking_config", lambda: cluster
        )
        monkeypatch.setattr(
            "vibeking.storage.queuefs.semantic_processor.get_vibe_fs",
            lambda: MagicMock(read_file=AsyncMock(side_effect=FileNotFoundError)),
        )
        manager = manager_over_source(MemoryConfigSource(), base_config=cluster)
        await manager.patch_account("a", {"output_language_override": "en"})
        await manager.patch_account("b", {"output_language_override": "ja"})
        vlm = LanguageAwareMockVLM()
        processor = SemanticProcessor(
            vlm_resolver=_TestVLMResolver(vlm), runtime_config_manager=manager
        )
        contexts = [
            RequestContext(user=UserIdentifier(account, "alice"), role=Role.USER)
            for account in ("a", "b")
        ]
        summaries = await asyncio.gather(
            *[
                processor._generate_text_summary(
                    "vibe://resources/readme.md",
                    "readme.md",
                    asyncio.Semaphore(1),
                    ctx=ctx,
                    file_content="This document must keep its language.".encode(),
                )
                for ctx in contexts
            ]
        )
        assert [item["summary"] for item in summaries] == [
            vlm.language_responses["en"],
            vlm.language_responses["ja"],
        ]
        await manager.patch_account("a", {"output_language_override": ""})
        await processor._generate_directory_semantics(
            "vibe://resources/project", [summaries[1]], [], ctx=contexts[0], total_entries=1
        )
        assert "Output Language: ja" in vlm.prompts_received[-1]
        assert cluster.output_language_override == "en"

    def test_override_set_wins_over_fallback(self):
        config = self._make_config(override="ja", fallback="en")
        result = resolve_output_language("Plain English text", config=config)
        assert result == "ja"

    def test_override_whitespace_treated_as_unset(self):
        config = self._make_config(override="   ")
        with patch.dict(os.environ, {"LC_ALL": "ja_JP.UTF-8"}):
            result = resolve_output_language(
                "これは\u65e5\u672c\u8a9eのテキストです", config=config
            )
        assert result == "ja"

    def test_locale_hint_used_when_content_has_no_language_signal(self):
        config = self._make_config(override="")
        with patch.dict(os.environ, {"LC_ALL": "ja_JP.UTF-8"}, clear=True):
            result = resolve_output_language("12345 ---", config=config)
        assert result == "ja"

    @pytest.mark.parametrize(
        "locale_value,expected",
        [
            ("Japanese_Japan.932", "ja"),
            ("Korean_Korea.949", "ko"),
            ("English_United States.1252", "en"),
        ],
    )
    def test_windows_locale_hint_values(self, locale_value, expected):
        assert _language_from_locale_value(locale_value) == expected

    def test_timezone_hint_used_when_locale_hint_absent(self):
        config = self._make_config(override="")
        with (
            patch.dict(os.environ, {"TZ": "Asia/Tokyo"}, clear=True),
            patch(
                "vibeking.session.memory.utils.language.locale.getlocale",
                return_value=("C", "UTF-8"),
            ),
        ):
            result = resolve_output_language("12345 ---", config=config)
        assert result == "ja"

    @pytest.mark.parametrize(
        "timezone_value,expected",
        [
            ("Tokyo Standard Time", "ja"),
            ("Eastern Standard Time", "en"),
        ],
    )
    def test_windows_timezone_hint_values(self, timezone_value, expected):
        assert _language_from_timezone_value(timezone_value) == expected

    @pytest.mark.parametrize(
        "timezone_value",
        [
            "Europe/Astrakhan",
            "Europe/Kaliningrad",
            "Europe/Kirov",
            "Europe/Moscow",
            "Europe/Samara",
            "Europe/Saratov",
            "Europe/Ulyanovsk",
            "Europe/Volgograd",
            "Asia/Anadyr",
            "Asia/Barnaul",
            "Asia/Chita",
            "Asia/Irkutsk",
            "Asia/Kamchatka",
            "Asia/Khandyga",
            "Asia/Krasnoyarsk",
            "Asia/Magadan",
            "Asia/Novokuznetsk",
            "Asia/Novosibirsk",
            "Asia/Omsk",
            "Asia/Sakhalin",
            "Asia/Srednekolymsk",
            "Asia/Tomsk",
            "Asia/Ust-Nera",
            "Asia/Vladivostok",
            "Asia/Yakutsk",
            "Asia/Yekaterinburg",
        ],
    )
    def test_every_russian_timezone_hints_russian(self, timezone_value):
        assert _language_from_timezone_value(timezone_value) == "ru"

    def test_timezone_hint_overrides_english_locale_for_weak_fallback(self):
        with patch.dict(
            os.environ,
            {"LC_ALL": "en_US.UTF-8", "TZ": "Asia/Tokyo"},
            clear=True,
        ):
            assert _resolve_system_fallback_language("en") == "ja"

    def test_non_english_locale_hint_wins_over_timezone(self):
        with patch.dict(
            os.environ,
            {"LC_ALL": "ko_KR.UTF-8", "TZ": "Asia/Tokyo"},
            clear=True,
        ):
            assert _resolve_system_fallback_language("en") == "ko"

    def test_local_timezone_hint_used_when_tz_env_absent(self):
        with (
            patch.dict(os.environ, {}, clear=True),
            patch(
                "vibeking.session.memory.utils.language.locale.getlocale",
                return_value=("C", "UTF-8"),
            ),
            patch(
                "vibeking.session.memory.utils.language.os.path.realpath",
                return_value="/usr/share/zoneinfo.default/Asia/Tokyo",
            ),
        ):
            assert _resolve_system_fallback_language("en") == "ja"

    def test_english_timezone_hint_used_when_locale_hint_absent(self):
        config = self._make_config(override="")
        with (
            patch.dict(os.environ, {"TZ": "America/New_York"}, clear=True),
            patch(
                "vibeking.session.memory.utils.language.locale.getlocale",
                return_value=("C", "UTF-8"),
            ),
        ):
            result = resolve_output_language("12345 ---", config=config)
        assert result == "en"

    def test_arabic_timezone_hint_used_when_locale_hint_absent(self):
        config = self._make_config(override="")
        with (
            patch.dict(os.environ, {"TZ": "Asia/Riyadh"}, clear=True),
            patch(
                "vibeking.session.memory.utils.language.locale.getlocale",
                return_value=("C", "UTF-8"),
            ),
        ):
            result = resolve_output_language("12345 ---", config=config)
        assert result == "ar"

    def test_content_language_wins_over_locale_hint(self):
        config = self._make_config(override="")
        with patch.dict(os.environ, {"LC_ALL": "ja_JP.UTF-8"}, clear=True):
            result = resolve_output_language(
                "This is an English document for testing language detection",
                config=config,
            )
        assert result == "en"

    def test_english_content_wins_over_japanese_timezone_hint(self):
        config = self._make_config(override="")
        with patch.dict(
            os.environ,
            {"LC_ALL": "en_US.UTF-8", "TZ": "Asia/Tokyo"},
            clear=True,
        ):
            result = resolve_output_language(
                "This is an English document for testing language detection",
                config=config,
            )
        assert result == "en"

    def test_short_latin_content_wins_over_japanese_timezone_hint(self):
        config = self._make_config(override="")
        with patch.dict(
            os.environ,
            {"LC_ALL": "en_US.UTF-8", "TZ": "Asia/Tokyo"},
            clear=True,
        ):
            result = resolve_output_language("Use Vim", config=config)
        assert result == "en"

    def test_conversation_override_set_bypasses_detection(self):
        config = self._make_config(override="en")
        conversation = "[user]: これは\u65e5\u672c\u8a9eのメッセージです\n[assistant]: reply"
        result = resolve_output_language_from_conversation(conversation, config=config)
        assert result == "en"

    def test_conversation_override_unset_detects_from_user_content(self):
        config = self._make_config(override="")
        conversation = "[user]: これは\u65e5\u672c\u8a9eのメッセージです\n[assistant]: reply"
        with patch.dict(os.environ, {"LC_ALL": "ja_JP.UTF-8"}):
            result = resolve_output_language_from_conversation(conversation, config=config)
        assert result == "ja"

    def test_indexed_conversation_detects_user_content(self):
        config = self._make_config(override="")
        conversation = "[0][user][alice]: \u65e5\u672c\u8a9eでお\u9858いします\n[1][assistant][bot]: 한국어 응답"
        result = resolve_output_language_from_conversation(conversation, config=config)
        assert result == "ja"
