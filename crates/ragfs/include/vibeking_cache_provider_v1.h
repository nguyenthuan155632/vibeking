#ifndef VIBEKING_CACHE_PROVIDER_V1_H
#define VIBEKING_CACHE_PROVIDER_V1_H

#include <stddef.h>
#include <stdint.h>

#if defined(_WIN32)
#define VK_CACHE_PROVIDER_EXPORT __declspec(dllexport)
#elif defined(__GNUC__) || defined(__clang__)
#define VK_CACHE_PROVIDER_EXPORT __attribute__((visibility("default")))
#else
#define VK_CACHE_PROVIDER_EXPORT
#endif

#ifdef __cplusplus
extern "C" {
#define VK_CACHE_ALIGNOF(type) alignof(type)
#else
#define VK_CACHE_ALIGNOF(type) _Alignof(type)
#endif

#define VK_CACHE_PROVIDER_ABI_V1 1u

/*
 * This V1 table is a breaking ABI revision. Every dynamic provider must be
 * rebuilt against this header before VibeKing can load it.
 */

#define VK_CACHE_STATUS_OK 0
#define VK_CACHE_STATUS_TIMEOUT 2
#define VK_CACHE_STATUS_UNAVAILABLE 3
#define VK_CACHE_STATUS_AUTHENTICATION 4
#define VK_CACHE_STATUS_PERMISSION_DENIED 5
#define VK_CACHE_STATUS_INVALID_ARGUMENT 6
#define VK_CACHE_STATUS_INVALID_DATA 7
#define VK_CACHE_STATUS_CROSS_SLOT 8
#define VK_CACHE_STATUS_READ_ONLY 9
#define VK_CACHE_STATUS_UNSUPPORTED_OPERATION 10
#define VK_CACHE_STATUS_INTERNAL 11

#define VK_CACHE_SET_CONDITION_NONE 0u
#define VK_CACHE_SET_CONDITION_NX 1u
#define VK_CACHE_SET_CONDITION_XX 2u

#define VK_CACHE_SET_APPLIED 0u
#define VK_CACHE_SET_CONDITION_NOT_MET 1u
#define VK_CACHE_ZADD_CONDITION_NONE 0u
#define VK_CACHE_ZADD_CONDITION_NX 1u
#define VK_CACHE_ZADD_CONDITION_GT 2u

#define VK_CACHE_LIST_BEFORE 0u
#define VK_CACHE_LIST_AFTER 1u
#define VK_CACHE_LIST_LEFT 0u
#define VK_CACHE_LIST_RIGHT 1u

#define VK_CACHE_SCRIPT_NULL 0u
#define VK_CACHE_SCRIPT_INTEGER 1u
#define VK_CACHE_SCRIPT_BYTES 2u
#define VK_CACHE_SCRIPT_ARRAY 3u
#define VK_CACHE_SCRIPT_BOOLEAN 4u

typedef struct {
    const uint8_t *data;
    size_t len;
} VkCacheByteSliceV1;

typedef struct {
    uint8_t *data;
    size_t len;
} VkCacheOwnedBufferV1;

typedef struct {
    VkCacheOwnedBufferV1 value;
    uint8_t present;
} VkCacheOptionalOwnedBufferV1;

typedef struct {
    VkCacheOwnedBufferV1 *items;
    size_t len;
} VkCacheOwnedBufferArrayV1;

typedef struct {
    VkCacheOptionalOwnedBufferV1 *items;
    size_t len;
} VkCacheOptionalOwnedBufferArrayV1;

typedef struct {
    VkCacheByteSliceV1 key;
    VkCacheByteSliceV1 value;
} VkCacheKeyValueV1;

typedef struct {
    VkCacheByteSliceV1 field;
    VkCacheByteSliceV1 value;
} VkCacheFieldValueV1;

typedef struct {
    VkCacheOwnedBufferV1 field;
    VkCacheOwnedBufferV1 value;
} VkCacheOwnedFieldValueV1;

typedef struct {
    VkCacheOwnedFieldValueV1 *items;
    size_t len;
} VkCacheOwnedFieldValueArrayV1;

typedef struct {
    double score;
    VkCacheByteSliceV1 member;
} VkCacheScoredMemberV1;

typedef struct {
    double score;
    VkCacheOwnedBufferV1 member;
} VkCacheOwnedScoredMemberV1;

typedef struct {
    VkCacheOwnedScoredMemberV1 *items;
    size_t len;
} VkCacheOwnedScoredMemberArrayV1;

typedef struct {
    double score;
    uint8_t present;
} VkCacheOptionalScoreV1;

typedef struct {
    VkCacheOptionalScoreV1 *items;
    size_t len;
} VkCacheOwnedOptionalScoreArrayV1;

typedef struct {
    double min;
    uint8_t min_exclusive;
    double max;
    uint8_t max_exclusive;
    uint64_t offset;
    uint32_t limit;
} VkCacheScoreRangeV1;

typedef struct {
    /* -1 means no expiration; otherwise milliseconds. */
    int64_t expiration_ms;
    uint32_t condition;
    uint8_t keep_ttl;
} VkCacheSetOptionsV1;

typedef struct {
    uint32_t condition;
} VkCacheZaddOptionsV1;

typedef struct VkCacheScriptValueV1 VkCacheScriptValueV1;

struct VkCacheScriptValueV1 {
    VkCacheOwnedBufferV1 bytes;
    VkCacheScriptValueV1 *items;
    size_t items_len;
    int64_t integer;
    uint32_t kind;
    uint8_t boolean;
};

typedef uint8_t *(*VkCacheHostAllocV1)(size_t size, size_t alignment);
typedef void (*VkCacheHostDeallocV1)(uint8_t *data, size_t size, size_t alignment);

typedef struct {
    uint32_t abi_version;
    size_t struct_size;
    VkCacheHostAllocV1 alloc;
    VkCacheHostDeallocV1 dealloc;
} VkCacheHostApiV1;

/*
 * Provider contract:
 *
 * - VibeKing consumes cache.params.library and passes the remaining fields
 *   to create as opaque JSON.
 * - Input slices and arrays are borrowed only for the duration of the callback.
 *   The provider must not retain their pointers after the callback returns.
 * - All callbacks use the C ABI. Exceptions and language-runtime panics must
 *   be caught inside the provider library.
 * - A successfully created provider handle must support concurrent calls.
 * - Every returned buffer, array, and nested item must be a separate,
 *   non-aliasing allocation created with host->alloc using its exact C size and
 *   alignment. Extra capacity, interior pointers, shared child buffers, and
 *   splitting one allocation across multiple returned objects are forbidden.
 * - Empty buffers and arrays must use the canonical NULL pointer plus zero
 *   length representation. Unused fields in optional and tagged outputs must
 *   also use their zero representation.
 * - On VK_CACHE_STATUS_OK, the error buffer must be empty and every output must
 *   be fully initialized. On any error status, normal outputs must remain in
 *   their zero representation and only the error buffer may be returned.
 * - The provider owns and must release all partially constructed output before
 *   returning an error. Once a successful output is returned, VibeKing owns
 *   every allocation and releases it through the matching host allocator.
 * - host->alloc may reject unreasonable sizes or invalid alignments by
 *   returning NULL. The provider must handle allocation failure.
 * - create, ping and close are required. Other callbacks are optional; NULL
 *   means that operation is unsupported.
 * - close is terminal and consumes the provider handle even when it returns an
 *   error status. It must stop and join provider-owned background work before
 *   returning. VibeKing never retries close and unloads the library only
 *   after close returns.
 */

typedef int32_t (*VkCacheProviderCreateV1)(
    const VkCacheHostApiV1 *host,
    VkCacheByteSliceV1 params_json,
    void **provider,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderPingV1)(
    void *provider,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderCloseV1)(
    void *provider,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderGetV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheOptionalOwnedBufferV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderSetV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheByteSliceV1 value,
    VkCacheSetOptionsV1 options,
    uint8_t *result,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderDelV1)(
    void *provider,
    const VkCacheByteSliceV1 *keys,
    size_t keys_len,
    uint64_t *removed,
    VkCacheOwnedBufferV1 *error);

typedef VkCacheProviderDelV1 VkCacheProviderUnlinkV1;

typedef int32_t (*VkCacheProviderMgetV1)(
    void *provider,
    const VkCacheByteSliceV1 *keys,
    size_t keys_len,
    VkCacheOptionalOwnedBufferArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderMsetV1)(
    void *provider,
    const VkCacheKeyValueV1 *entries,
    size_t entries_len,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderIncrbyV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t delta,
    int64_t *value,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderExpireV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint64_t duration_ms,
    uint8_t *applied,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderHgetV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheByteSliceV1 field,
    VkCacheOptionalOwnedBufferV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderHgetallV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheOwnedFieldValueArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderHsetV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    const VkCacheFieldValueV1 *entries,
    size_t entries_len,
    uint64_t *added,
    VkCacheOwnedBufferV1 *error);

typedef VkCacheProviderHsetV1 VkCacheProviderHsetnxV1;

typedef int32_t (*VkCacheProviderSismemberV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheByteSliceV1 member,
    uint8_t *present,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderSmembersV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheOwnedBufferArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderScardV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint64_t *count,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZaddV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    const VkCacheScoredMemberV1 *entries,
    size_t entries_len,
    uint64_t *added,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZaddConditionalV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheZaddOptionsV1 options,
    const VkCacheScoredMemberV1 *entries,
    size_t entries_len,
    uint64_t *added,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZmscoreV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    const VkCacheByteSliceV1 *members,
    size_t members_len,
    VkCacheOwnedOptionalScoreArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZscanV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheByteSliceV1 pattern,
    uint32_t count,
    VkCacheOwnedBufferArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZrangeByScoreV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    VkCacheScoreRangeV1 range,
    VkCacheOwnedScoredMemberArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZcardV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint64_t *count,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderServerTimeForKeyV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint64_t *time_ms,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderZremV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    const VkCacheByteSliceV1 *members,
    size_t members_len,
    uint64_t *removed,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderListPushV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    const VkCacheByteSliceV1 *values,
    size_t values_len,
    uint64_t *length,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderListPopV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint8_t has_count,
    uint64_t count,
    VkCacheOwnedBufferArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLlenV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint64_t *length,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLrangeV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t start,
    int64_t stop,
    VkCacheOwnedBufferArrayV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLindexV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t index,
    VkCacheOptionalOwnedBufferV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLsetV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t index,
    VkCacheByteSliceV1 value,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLtrimV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t start,
    int64_t stop,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLremV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    int64_t count,
    VkCacheByteSliceV1 value,
    uint64_t *removed,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLinsertV1)(
    void *provider,
    VkCacheByteSliceV1 key,
    uint32_t position,
    VkCacheByteSliceV1 pivot,
    VkCacheByteSliceV1 value,
    int64_t *length,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderLmoveV1)(
    void *provider,
    VkCacheByteSliceV1 source,
    VkCacheByteSliceV1 destination,
    uint32_t source_direction,
    uint32_t destination_direction,
    VkCacheOptionalOwnedBufferV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef int32_t (*VkCacheProviderExecuteScriptV1)(
    void *provider,
    VkCacheByteSliceV1 script_id,
    VkCacheByteSliceV1 script_source,
    const VkCacheByteSliceV1 *keys,
    size_t keys_len,
    const VkCacheByteSliceV1 *args,
    size_t args_len,
    VkCacheScriptValueV1 *output,
    VkCacheOwnedBufferV1 *error);

typedef struct {
    uint32_t abi_version;
    size_t struct_size;
    VkCacheProviderCreateV1 create;
    VkCacheProviderPingV1 ping;
    VkCacheProviderCloseV1 close;
    VkCacheProviderGetV1 get;
    VkCacheProviderSetV1 set;
    VkCacheProviderDelV1 del;
    VkCacheProviderMgetV1 mget;
    VkCacheProviderMsetV1 mset;
    VkCacheProviderIncrbyV1 incrby;
    VkCacheProviderSismemberV1 sismember;
    VkCacheProviderSmembersV1 smembers;
    VkCacheProviderScardV1 scard;
    VkCacheProviderListPushV1 lpush;
    VkCacheProviderListPushV1 rpush;
    VkCacheProviderListPopV1 lpop;
    VkCacheProviderListPopV1 rpop;
    VkCacheProviderLlenV1 llen;
    VkCacheProviderLrangeV1 lrange;
    VkCacheProviderLindexV1 lindex;
    VkCacheProviderLsetV1 lset;
    VkCacheProviderLtrimV1 ltrim;
    VkCacheProviderLremV1 lrem;
    VkCacheProviderLinsertV1 linsert;
    VkCacheProviderLmoveV1 lmove;
    VkCacheProviderExecuteScriptV1 execute_script;
    VkCacheProviderExpireV1 expire;
    VkCacheProviderHgetV1 hget;
    VkCacheProviderHsetV1 hset;
    VkCacheProviderZaddV1 zadd;
    VkCacheProviderZscanV1 zscan;
    VkCacheProviderZremV1 zrem;
    VkCacheProviderUnlinkV1 unlink;
    VkCacheProviderZrangeByScoreV1 zrangebyscore;
    VkCacheProviderHgetallV1 hgetall;
    VkCacheProviderZcardV1 zcard;
    VkCacheProviderServerTimeForKeyV1 server_time_for_key;
    VkCacheProviderHsetnxV1 hsetnx;
    VkCacheProviderZaddConditionalV1 zadd_conditional;
    VkCacheProviderZmscoreV1 zmscore;
} VkCacheProviderApiV1;

/* The only symbol resolved by DynamicProvider. */
VK_CACHE_PROVIDER_EXPORT
const VkCacheProviderApiV1 *vibeking_cache_provider_v1(void);

#ifdef __cplusplus
}
#endif

#endif
