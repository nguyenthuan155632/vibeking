export type HomeT = (key: string, options?: Record<string, unknown>) => string

export type {
  ConsoleDashboardSummaryResult as ConsoleDashboardSummary,
  ConsoleSeriesResult as ConsoleSeries,
  ConsoleContextCommitItem as ContextCommitItem,
  ConsoleContextCounts as ContextCounts,
  ConsoleRetrievalCounts as RetrievalCounts,
  ConsoleTokenCounts as TokenCounts,
  ConsoleTokenSeriesItem as TokenSeriesItem,
} from '@vk-server/api/v1/console'

export type TokenPoint = {
  date: string
  /** Set only for hourly series. */
  hour?: number
  embedding_input: number
  total: number
  vlm_input: number
  vlm_output: number
}
