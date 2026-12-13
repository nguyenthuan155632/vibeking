export type JsonObject = Record<string, unknown>

export type VkResponseStatus = 'success' | 'error' | (string & {})

export type VkEnvelope<TResult = unknown> = {
  result?: TResult
  status?: VkResponseStatus
  telemetry?: unknown
}

export type VkErrorEnvelope = {
  error?: {
    code?: string
    detail?: unknown
    details?: unknown
    message?: string
  }
  status?: VkResponseStatus
}

export type VkDisabledResult = {
  enabled: false
  message?: string
}

export type VkMaybeDisabled = {
  enabled?: boolean
  message?: string
}

export type PaginatedResult<TItem> = {
  items?: TItem[]
  page?: number
  page_size?: number
  total?: number
}
