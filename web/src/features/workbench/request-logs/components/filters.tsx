import { RefreshCwIcon, SearchIcon } from 'lucide-react'
import type * as React from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '#/shared/lib/utils'
import { Button } from '#/shared/ui/button'
import { Input } from '#/shared/ui/input'

import {
  API_TYPE_SUGGESTIONS,
  LOG_TYPE_FILTERS,
  STATUS_CODE_SUGGESTIONS,
} from '#/features/workbench/request-logs/constants/audit'
import type {
  AuditFilters,
  LogTypeFilter,
} from '#/features/workbench/request-logs/types/audit'

type RequestLogFiltersProps = {
  draftFilters: AuditFilters
  filters: AuditFilters
  isFetching: boolean
  onDraftFiltersChange: React.Dispatch<React.SetStateAction<AuditFilters>>
  onLogTypeChange: (logType: LogTypeFilter) => void
  onRefresh: () => void
  onReset: () => void
  onSearch: () => void
  zeroResult: boolean
}

export function RequestLogFilters({
  draftFilters,
  filters,
  isFetching,
  onDraftFiltersChange,
  onLogTypeChange,
  onRefresh,
  onReset,
  onSearch,
  zeroResult,
}: RequestLogFiltersProps) {
  const { t } = useTranslation('requestLogs')

  return (
    <form
      className="flex min-w-0 flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch()
      }}
    >
      <div className="relative min-w-60 flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={draftFilters.requestId}
          onChange={(event) =>
            onDraftFiltersChange((current) => ({
              ...current,
              requestId: event.target.value,
            }))
          }
          placeholder={t('filters.requestIdPlaceholder')}
          className="pl-9 font-mono text-xs!"
        />
      </div>
      <Input
        value={draftFilters.statusCode}
        onChange={(event) =>
          onDraftFiltersChange((current) => ({
            ...current,
            statusCode: event.target.value.replace(/\D/g, '').slice(0, 3),
          }))
        }
        placeholder={t('filters.statusCodePlaceholder')}
        aria-label={t('filters.statusCodePlaceholder')}
        className="w-[130px] bg-card"
        inputMode="numeric"
        list="log-status-codes"
      />
      <datalist id="log-status-codes">
        {STATUS_CODE_SUGGESTIONS.map((code) => (
          <option key={code} value={code} />
        ))}
      </datalist>
      <Input
        value={draftFilters.apiType}
        onChange={(event) =>
          onDraftFiltersChange((current) => ({
            ...current,
            apiType: event.target.value,
          }))
        }
        placeholder={t('filters.apiTypePlaceholder')}
        aria-label={t('filters.apiTypePlaceholder')}
        className="w-[130px] bg-card"
        list="log-api-types"
      />
      <datalist id="log-api-types">
        {API_TYPE_SUGGESTIONS.map((type) => (
          <option key={type} value={type} />
        ))}
      </datalist>
      <div className="flex rounded-lg border border-border p-[3px]">
        {LOG_TYPE_FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filters.logType === item}
            onClick={() => onLogTypeChange(item)}
            className={cn(
              'h-8 rounded-md px-3 text-[13px] whitespace-nowrap text-body outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
              filters.logType === item &&
                'bg-accent font-medium text-foreground',
            )}
          >
            {t(`filters.${item}`)}
          </button>
        ))}
      </div>
      <Button type="submit" disabled={isFetching}>
        <SearchIcon />
        {t('query')}
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={onReset}
        disabled={isFetching}
      >
        {t('reset')}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t('refresh')}
        title={t('refresh')}
        onClick={onRefresh}
        disabled={isFetching || zeroResult}
      >
        <RefreshCwIcon className={cn(isFetching && 'animate-spin')} />
      </Button>
    </form>
  )
}
