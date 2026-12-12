import { useMemo } from 'react'

import {
  CountUp,
  EmptyState,
  Panel,
} from '#/features/workbench/home/components/panel'
import {
  COMMIT_BUCKET_HOURS,
  COMMIT_LEVELS,
  COMMIT_SERIES_DAYS,
} from '#/features/workbench/home/constants/dashboard'
import {
  formatDay,
  formatNumber,
  getLastDaysRange,
  isDisabledPayload,
} from '#/features/workbench/home/lib/format'
import {
  commitLevel,
  normalizeCommitItems,
} from '#/features/workbench/home/lib/normalize'
import type {
  ConsoleSeries,
  ContextCommitItem,
  HomeT,
} from '#/features/workbench/home/types/dashboard'
import { Skeleton } from '#/shared/ui/skeleton'

const LABEL_EVERY_DAYS = 5

const OPERATIONS = [
  ['add_resource', 'addResource'],
  ['add_skill', 'addSkill'],
  ['session_add_message', 'sessionAddMessage'],
  ['session_commit', 'sessionCommit'],
] as const

function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}h`
}

export function ContextCommitsPanel({
  data,
  disabled: disabledProp,
  disabledMessage,
  isError,
  isLoading,
  t,
}: {
  data: ConsoleSeries<ContextCommitItem> | undefined
  disabled: boolean
  disabledMessage: string
  isError: boolean
  isLoading: boolean
  t: HomeT
}) {
  const items = useMemo(() => normalizeCommitItems(data?.items), [data?.items])
  const disabled = disabledProp || isDisabledPayload(data)
  const ready = !isLoading && !isError && !disabled && items.length > 0

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="eyebrow">
            {t('contextCommits.title', { days: COMMIT_SERIES_DAYS })}
          </h2>
          {ready ? (
            <div className="figure-num mt-2.5 text-[40px]">
              <CountUp
                value={items.reduce((total, item) => total + item.total, 0)}
              />
            </div>
          ) : null}
        </div>
        {ready ? (
          <div
            aria-hidden="true"
            className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground"
          >
            <span>0</span>
            {COMMIT_LEVELS.map(({ color }) => (
              <span
                key={color}
                className="size-3 rounded-full"
                style={{ backgroundColor: color }}
              />
            ))}
            <span>{COMMIT_LEVELS[COMMIT_LEVELS.length - 2].upTo}+</span>
          </div>
        ) : null}
      </div>

      <div className="mt-5">
        {isLoading ? (
          <Skeleton className="h-[180px] w-full" />
        ) : ready ? (
          <CommitGrid items={items} t={t} />
        ) : (
          <EmptyState>
            {isError
              ? t('requestFailed')
              : disabled
                ? disabledMessage
                : t('contextCommits.empty')}
          </EmptyState>
        )}
      </div>
    </Panel>
  )
}

function CommitGrid({
  items,
  t,
}: {
  items: ReturnType<typeof normalizeCommitItems>
  t: HomeT
}) {
  const bySlot = new Map(
    items.map((item) => [`${item.date}|${item.hour}`, item]),
  )
  const days = [...new Set(items.map((item) => item.date))].sort()
  const today = getLastDaysRange(1).endDate
  const currentHour = new Date().getHours()
  const columns = {
    gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[640px] gap-3.5">
        <div className="flex w-10 shrink-0 flex-col gap-1.5 text-right font-mono text-[11px] leading-5 text-muted-foreground">
          {COMMIT_BUCKET_HOURS.map((hour) => (
            <span key={hour}>{hourLabel(hour)}</span>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          {COMMIT_BUCKET_HOURS.map((hour) => (
            <div key={hour} className="grid gap-1" style={columns}>
              {days.map((date) => {
                const item = bySlot.get(`${date}|${hour}`)
                const count = item?.total ?? 0
                const upcoming = date === today && hour > currentHour
                const level = commitLevel(count)
                const slot = `${formatDay(date, { day: 'numeric', month: 'short' })} ${hourLabel(hour)}–${hourLabel(hour + 4)}`
                const details = OPERATIONS.filter(
                  ([key]) => (item?.[key] ?? 0) > 0,
                ).map(
                  ([key, label]) =>
                    `${t(`contextCommits.operations.${label}`)}: ${formatNumber(item?.[key])}`,
                )
                return (
                  <div
                    key={date}
                    title={[
                      upcoming
                        ? `${slot} · ${t('contextCommits.upcoming')}`
                        : `${slot} · ${t('contextCommits.count', { count, formatted: formatNumber(count) })}`,
                      ...details,
                    ].join('\n')}
                    className="flex h-5 items-center justify-center"
                  >
                    {upcoming ? (
                      <span className="size-2 rounded-full border border-dashed border-faint" />
                    ) : (
                      <span
                        className="rounded-full"
                        style={{
                          backgroundColor: level.color,
                          height: level.size,
                          width: level.size,
                        }}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          ))}
          <div
            className="mt-1.5 grid gap-1 font-mono text-[11px] text-muted-foreground"
            style={columns}
          >
            {days.map((date, index) => (
              <span
                key={date}
                className="flex justify-center whitespace-nowrap"
              >
                {(days.length - 1 - index) % LABEL_EVERY_DAYS === 0
                  ? formatDay(date, { day: 'numeric', month: 'numeric' })
                  : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
