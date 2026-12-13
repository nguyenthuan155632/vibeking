export const COMMIT_SERIES_DAYS = 30
export const COMMIT_BUCKET_HOURS = [0, 4, 8, 12, 16, 20] as const

/** Ranges offered above the token chart. `day` is drawn hour by hour. */
export const TOKEN_RANGES = [
  { id: 'day', days: 1 },
  { id: 'week', days: 7 },
  { id: 'fortnight', days: 14 },
  { id: 'quarter', days: 90 },
] as const

export type TokenRangeId = (typeof TOKEN_RANGES)[number]['id']

export const TOKEN_COLORS = {
  embedding: 'var(--home-token-embedding)',
  input: 'var(--home-token-input)',
  output: 'var(--home-token-output)',
}

/** Dot colour and size by commits per bucket; the last level is open-ended. */
export const COMMIT_LEVELS = [
  { upTo: 0, color: 'var(--heatmap-empty)', size: 8 },
  { upTo: 20, color: 'var(--heatmap-level-1)', size: 12 },
  { upTo: 60, color: 'var(--heatmap-level-2)', size: 14 },
  { upTo: 120, color: 'var(--heatmap-level-3)', size: 16 },
  { upTo: Infinity, color: 'var(--heatmap-level-4)', size: 18 },
] as const
