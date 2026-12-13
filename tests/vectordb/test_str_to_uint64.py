# Copyright (c) 2026 Beijing Volcano Engine Technology Co., Ltd.
# SPDX-License-Identifier: AGPL-3.0

import vibeking.storage.vectordb.utils.str_to_uint64 as subject
from vibeking.storage.vectordb.collection.local_collection import (
    get_or_create_local_collection,
)


def test_str_to_uint64_preserves_stable_utf8_hashes():
    assert subject.str_to_uint64("abc") == 4952883123889572249
    assert subject.str_to_uint64("デプロイ") == 8951333299981047620


def test_local_collection_round_trips_string_primary_keys():
    collection = get_or_create_local_collection(
        meta_data={
            "CollectionName": "string_pk_compat",
            "Fields": [
                {"FieldName": "id", "FieldType": "string", "IsPrimaryKey": True},
                {"FieldName": "uri", "FieldType": "path"},
                {"FieldName": "vector", "FieldType": "vector", "Dim": 4},
            ],
        }
    )

    inserted = collection.upsert_data(
        [
            {
                "id": "デプロイ-1",
                "uri": "vibe://resources/string-pk",
                "vector": [1.0, 0.0, 0.0, 0.0],
            }
        ]
    )
    fetched = collection.fetch_data(["デプロイ-1"])
    collection.delete_data(["デプロイ-1"])
    missing = collection.fetch_data(["デプロイ-1"])

    assert inserted.ids == ["デプロイ-1"]
    assert [(item.id, item.fields["uri"]) for item in fetched.items] == [
        ("デプロイ-1", "vibe://resources/string-pk")
    ]
    assert missing.ids_not_exist == ["デプロイ-1"]
