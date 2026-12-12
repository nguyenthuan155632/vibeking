import type {
  AuditFilters,
  LogTypeFilter,
} from '#/features/workbench/request-logs/types/audit'

export const DEFAULT_FILTERS: AuditFilters = {
  apiType: '',
  logType: 'all',
  requestId: '',
  statusCode: '',
}

export const LOG_TYPE_FILTERS: LogTypeFilter[] = ['all', 'error']

export const DEFAULT_PAGE_SIZE = 10

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

/** The server stops counting matches here. */
export const AUDIT_TOTAL_LIMIT = 1000

/** Suggested values; any other value can be typed. */
export const STATUS_CODE_SUGGESTIONS = [
  200, 201, 202, 204, 400, 403, 404, 409, 422, 429, 500, 503,
] as const

export const API_TYPE_SUGGESTIONS = [
  'content',
  'filesystem',
  'observer',
  'resources',
  'search',
  'sessions',
  'skills',
  'system',
  'tasks',
] as const
