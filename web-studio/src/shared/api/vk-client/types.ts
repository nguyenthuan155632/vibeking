import type { AxiosInstance, AxiosResponse } from 'axios'

import type { Client } from '#/gen/vk-client/client'

export const DEFAULT_API_KEY_STORAGE_KEY = 'vk_console_api_key'

export interface VkConnectionState {
  adminApiKey: string
  apiKey: string
  accountId: string
  identityHeaders: boolean
  trustedAuth?: boolean
  userId: string
}

export interface VkClientOptions {
  credentialScope?: 'auto' | 'data' | 'control'
  apiKeyStorageKey?: string
  axios?: AxiosInstance
  baseUrl?: string
  bindSdkClient?: boolean
  connection?: Partial<VkConnectionState>
  defaultHeaders?: Record<string, string>
  defaultTelemetry?: boolean
}

export interface VkClientAdapter {
  client: Client
  instance: AxiosInstance
  clearConnection: () => VkConnectionState
  getConnection: () => Readonly<VkConnectionState>
  getOptions: () => Readonly<
    Required<
      Pick<
        VkClientOptions,
        'apiKeyStorageKey' | 'baseUrl' | 'defaultTelemetry' | 'credentialScope'
      >
    >
  >
  setConnection: (next: Partial<VkConnectionState>) => VkConnectionState
  setOptions: (
    next: Partial<
      Pick<
        VkClientOptions,
        'apiKeyStorageKey' | 'baseUrl' | 'defaultTelemetry' | 'credentialScope'
      >
    >,
  ) => Readonly<
    Required<
      Pick<
        VkClientOptions,
        'apiKeyStorageKey' | 'baseUrl' | 'defaultTelemetry' | 'credentialScope'
      >
    >
  >
}

export interface VkErrorEnvelope {
  status?: string
  error?: {
    code?: string
    detail?: unknown
    details?: unknown
    message?: string
  }
}

export interface VkClientErrorOptions {
  code: string
  details?: unknown
  message: string
  requestId?: string
  responseBody?: unknown
  statusCode?: number
}

export interface VkSuccessEnvelope<TResult = unknown> {
  result?: TResult
  status?: string
  telemetry?: unknown
}

export type VkResponse<TResult = unknown> = AxiosResponse<unknown> & {
  data: VkSuccessEnvelope<TResult> | TResult | unknown
}
