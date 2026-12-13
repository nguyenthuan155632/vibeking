export * from '#/gen/vk-client'

export {
  createVkClient,
  getVkClient,
  vkClient,
} from '#/shared/api/vk-client/client'
export {
  VkClientError,
  getVkResult,
  isVkClientError,
  normalizeVkClientError,
  unwrapVkResponse,
} from '#/shared/api/vk-client/errors'
export {
  DEFAULT_API_KEY_STORAGE_KEY,
  type VkClientAdapter,
  type VkClientErrorOptions,
  type VkClientOptions,
  type VkConnectionState,
  type VkErrorEnvelope,
  type VkResponse,
  type VkSuccessEnvelope,
} from '#/shared/api/vk-client/types'
