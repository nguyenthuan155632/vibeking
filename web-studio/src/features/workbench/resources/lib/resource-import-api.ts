import type { ResourceImportRequest } from '#/features/workbench/resources/lib/resource-import-types'
import type { VkClientAdapter } from '#/shared/api/vk-client/index'
import { postResources } from '#/shared/api/vk-client/index'

type GeneratedResourceBody = Parameters<typeof postResources>[0]['body']

/**
 * The checked-in generated client can lag behind Web Studio resource options.
 * Isolate that compatibility boundary here instead of weakening every caller.
 */
export function postResourceImport(
  body: ResourceImportRequest,
  options: { client: VkClientAdapter['client']; signal: AbortSignal },
) {
  return postResources({
    body: body as GeneratedResourceBody,
    ...options,
  })
}
