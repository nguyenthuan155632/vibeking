export interface VkHttpConfig {
  baseUrl?: string;
  endpoint?: string;
  apiKey?: string;
  account?: string;
  user?: string;
  sendIdentityHeaders?: boolean;
  userAgent?: string;
  [key: string]: unknown;
}

export interface VkHttpRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  actorPeerId?: string;
}

export interface VkHttpEnvelope {
  ok: boolean;
  status: number;
  result: any;
  error?: any;
  traceId?: string;
}

export function buildVkHeaders(
  cfg?: VkHttpConfig,
  options?: {
    actorPeerId?: string;
    identityHeaders?: boolean;
    extraHeaders?: Record<string, string>;
  },
): Record<string, string>;

export function createVkHttp(
  cfg?: VkHttpConfig,
  options?: {
    defaultTimeoutMs?: number;
    minTimeoutMs?: number;
    resolveActorPeerId?: () => string;
    identityHeaders?: boolean;
    extraHeaders?: Record<string, string>;
    requireJsonBody?: boolean;
  },
): (
  path: string,
  init?: RequestInit,
  options?: VkHttpRequestOptions,
) => Promise<VkHttpEnvelope>;
