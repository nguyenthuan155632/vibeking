import type { RequestLogStatus } from '#/features/workbench/request-logs/types/audit'

export function normalizeStatus(statusCode?: number): RequestLogStatus {
  return statusCode !== undefined && statusCode >= 200 && statusCode < 400
    ? 'success'
    : 'error'
}

/** "12.13" and "07:04:55" in local time. */
export function formatTimeParts(value?: string): { day: string; time: string } {
  const date = new Date(value ?? '')
  if (Number.isNaN(date.getTime())) return { day: '', time: value || '-' }
  const pad = (part: number) => String(part).padStart(2, '0')
  return {
    day: `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`,
    time: [date.getHours(), date.getMinutes(), date.getSeconds()]
      .map(pad)
      .join(':'),
  }
}

export function formatDuration(value?: number): string {
  if (value === undefined) {
    return '-'
  }

  if (value < 1000) {
    return `${Math.round(value)} ms`
  }

  return `${(value / 1000).toFixed(2)} s`
}

export function formatPercent(value?: number): string {
  if (value === undefined) return '-'
  return `${Math.round(value * 100)}%`
}

const METHOD_TONES: Record<string, string> = {
  DELETE: 'text-destructive',
  GET: 'text-info',
  PATCH: 'text-warning',
  POST: 'text-success',
  PUT: 'text-warning',
}

export function methodTone(method: string): string {
  return METHOD_TONES[method] ?? 'text-muted-foreground'
}
