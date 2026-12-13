import { showErrorToast } from '#/shared/lib/error-toast'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  CheckIcon,
  CircleDashedIcon,
  LayersIcon,
  LoaderCircleIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { QueueStatusCard } from '#/features/workbench/monitoring/components/queue-status-card'
import { commitSession } from '#/features/workbench/sessions/lib/api'
import { TaskDetailSheet } from '#/features/workbench/tasks/components/task-detail-sheet'
import { localizeSkippedCommit } from '#/features/workbench/tasks/lib/localize-commit-result'
import type {
  TaskStatusFilter,
  TaskTypeFilter,
} from '#/features/workbench/tasks/lib/task-list'
import { fetchTasks, MAX_TASKS } from '#/features/workbench/tasks/lib/task-list'
import type { StepState } from '#/features/workbench/tasks/lib/task-pipeline'
import { getTaskPipelineGroups } from '#/features/workbench/tasks/lib/task-pipeline'
import type { TaskRecord } from '#/features/workbench/tasks/lib/task-record'
import { normalizeTaskStatus } from '#/features/workbench/tasks/lib/task-record'
import {
  formatDurationString,
  formatTaskDuration,
  formatTaskProcessingDuration,
  getAverageTaskDurationSeconds,
  getTaskDate,
} from '#/features/workbench/tasks/lib/task-time'
import { postResources } from '#/gen/vk-client'
import { formatDateTime } from '#/i18n/format'
import { getVkResult, vkClient } from '#/shared/api/vk-client/index'
import { cn } from '#/shared/lib/utils'
import { Pager } from '#/shared/components/pager'
import { PageHeader, StatCard, StatusDot } from '#/shared/components/page'
import type { StatusTone } from '#/shared/components/page'
import { Button } from '#/shared/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/shared/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/shared/ui/table'

const DEFAULT_PAGE_SIZE = 20
const PAGE_SIZE_OPTIONS = [20, 50, 100] as const
const TASK_TYPE_OPTIONS: Exclude<TaskTypeFilter, 'all'>[] = [
  'compile',
  'session_commit',
  'add_resource',
  'add_skill',
  'connector_import',
  'admin_reindex',
  'snapshot_restore_reindex',
]
const TASK_STATUS_OPTIONS: Exclude<TaskStatusFilter, 'all'>[] = [
  'pending',
  'running',
  'cancelling',
  'completed',
  'failed',
  'cancelled',
]

const STATUS_TONES: Record<string, StatusTone> = {
  cancelled: 'idle',
  cancelling: 'warn',
  completed: 'good',
  failed: 'bad',
  pending: 'warn',
  running: 'info',
}

const STEP_ICONS: Record<StepState, { className: string; Icon: LucideIcon }> = {
  completed: { className: 'text-success', Icon: CheckIcon },
  failed: { className: 'text-destructive', Icon: XIcon },
  pending: { className: 'text-faint', Icon: CircleDashedIcon },
  running: { className: 'animate-spin text-info', Icon: LoaderCircleIcon },
}

function formatCreated(task: TaskRecord): string {
  const date = getTaskDate(task)
  return date
    ? formatDateTime(date, {
        day: 'numeric',
        hour: '2-digit',
        hour12: false,
        minute: '2-digit',
        month: 'short',
      })
    : '-'
}

export function TasksRoute() {
  const navigate = useNavigate()
  const { t } = useTranslation('tasksPage')
  const { identityScopeKey } = useAppConnection()
  const queryClient = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE)
  const [taskType, setTaskType] = React.useState<TaskTypeFilter>('all')
  const [statusFilter, setStatusFilter] =
    React.useState<TaskStatusFilter>('all')
  const [dedupByResource, setDedupByResource] = React.useState<boolean>(true)
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null,
  )
  const tasksQuery = useQuery({
    queryFn: () => fetchTasks(taskType, statusFilter),
    queryKey: ['tasks', identityScopeKey, taskType, statusFilter],
    refetchInterval: 10_000,
  })
  const rawTasks = tasksQuery.data ?? []
  const allTasks = React.useMemo(() => {
    if (!dedupByResource) return rawTasks
    const map = new Map<string, TaskRecord>()
    for (const t of rawTasks) {
      const key =
        t.resource_id && t.task_type !== 'compile'
          ? `res:${t.resource_id}`
          : `task:${t.task_id}`
      if (!map.has(key)) {
        map.set(key, t)
      }
    }
    return Array.from(map.values())
  }, [rawTasks, dedupByResource])
  const pageOffset = (page - 1) * pageSize
  const tasks = allTasks.slice(pageOffset, pageOffset + pageSize)
  const totalPages = Math.max(1, Math.ceil(allTasks.length / pageSize))
  const hasActiveFilters = taskType !== 'all' || statusFilter !== 'all'

  const retryMutation = useMutation({
    mutationFn: async (task: TaskRecord) => {
      if (task.task_id?.startsWith('mock_task_')) {
        return { res: { ok: true }, task }
      }
      if (!task.resource_id) {
        throw new Error(t('labels.missingResource'))
      }

      // ── 1. Exact task_type match first (independent of the URI prefix) ─────
      if (task.task_type === 'session_commit') {
        const res = await commitSession(task.resource_id)
        if (res.status === 'skipped' || res.reason === 'no_messages') {
          return { res, task, skippedReason: res.reason ?? 'skipped' }
        }
        return { res, task }
      }
      const resourceUri = task.resource_id || ''

      if (resourceUri.startsWith('vibe://')) {
        const resp = await vkClient.instance.post('/api/v1/content/reindex', {
          uri: resourceUri,
          wait: false,
        })
        const json = resp.data
        if (json.status === 'error' || json.error) {
          throw new Error(
            json.error?.message || json.message || t('labels.requeueFailed'),
          )
        }
        return { res: json, task }
      }

      if (
        resourceUri.startsWith('http://') ||
        resourceUri.startsWith('https://')
      ) {
        const res = await getVkResult(
          postResources({
            body: {
              path: resourceUri,
              reason: `Re-queued task: ${task.task_id}`,
            },
          }),
        )
        return { res, task }
      }

      const resp = await vkClient.instance.post('/api/v1/content/reindex', {
        uri: resourceUri,
        wait: false,
      })
      const json = resp.data
      if (json.status === 'error' || json.error) {
        throw new Error(
          json.error?.message || json.message || t('labels.requeueFailed'),
        )
      }
      return { res: json, task }
    },
    onError: (error) => {
      showErrorToast(error)
    },
    onSuccess: async (result) => {
      if ('skippedReason' in result && result.skippedReason) {
        toast.info(localizeSkippedCommit(result.skippedReason, t))
        return
      }
      toast.success(t('labels.requeueSubmitted'))
      await queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })

  React.useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const renderStatus = (task: TaskRecord) => {
    const taskId = task.task_id
    const status = normalizeTaskStatus(task.status)
    const isRetrying =
      retryMutation.isPending && retryMutation.variables.task_id === taskId
    return (
      <span className="inline-flex items-center gap-1.5">
        <StatusDot tone={STATUS_TONES[status] ?? 'idle'}>
          {t(`status.${status}`)}
        </StatusDot>
        {status === 'failed' ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={isRetrying}
            title={t('actions.retrigger')}
            onClick={(event) => {
              event.stopPropagation()
              retryMutation.mutate(task)
            }}
          >
            {isRetrying ? (
              <LoaderCircleIcon className="animate-spin" />
            ) : (
              <RotateCcwIcon />
            )}
          </Button>
        ) : null}
      </span>
    )
  }

  const renderPipeline = (task: TaskRecord) => {
    const steps = getTaskPipelineGroups(task, t).flatMap((group) =>
      group.type === 'serial' ? [group.step] : group.steps,
    )
    return (
      <div className="flex items-center gap-1.5">
        {steps.map((step, index) => {
          const { className, Icon } = STEP_ICONS[step.state]
          return (
            <React.Fragment key={step.name}>
              {index > 0 ? (
                <ArrowRightIcon className="size-3.5 shrink-0 text-faint" />
              ) : null}
              <span
                title={t(`pipeline.status.${step.state}`)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2 py-[3px] text-xs whitespace-nowrap"
              >
                <Icon className={cn('size-3 shrink-0', className)} />
                {step.name}
              </span>
            </React.Fragment>
          )
        })}
      </div>
    )
  }

  const queueRows = React.useMemo(() => {
    const map: Record<
      string,
      { processing: number; pending: number; completed: number; errors: number }
    > = {
      Embedding: { processing: 0, pending: 0, completed: 0, errors: 0 },
      Semantic: { processing: 0, pending: 0, completed: 0, errors: 0 },
      ExternalParse: { processing: 0, pending: 0, completed: 0, errors: 0 },
      SessionCommit: { processing: 0, pending: 0, completed: 0, errors: 0 },
      'Semantic-Nodes': { processing: 0, pending: 0, completed: 0, errors: 0 },
    }

    for (const item of allTasks) {
      const st = normalizeTaskStatus(item.status)

      if (item.task_type === 'session_commit') {
        if (st === 'running') map.SessionCommit.processing++
        else if (st === 'pending') map.SessionCommit.pending++
        else if (st === 'completed') map.SessionCommit.completed++
        else if (st === 'failed') map.SessionCommit.errors++
      } else if (
        item.task_type === 'admin_reindex' ||
        item.task_type === 'snapshot_restore_reindex'
      ) {
        if (st === 'pending') map.ExternalParse.pending++
        else map.ExternalParse.completed++

        if (st === 'running') map.Embedding.processing++
        else if (st === 'pending') map.Embedding.pending++
        else if (st === 'completed') map.Embedding.completed++
        else if (st === 'failed') map.Embedding.errors++
      } else {
        // add_resource / add_skill / connector_import cover: parsing (ExternalParse) -> semantic extraction (Semantic) + vector indexing (Embedding)
        if (st === 'running') {
          map.ExternalParse.processing++
          map.Semantic.processing++
          map.Embedding.processing++
        } else if (st === 'pending') {
          map.ExternalParse.pending++
          map.Semantic.pending++
          map.Embedding.pending++
        } else if (st === 'completed') {
          map.ExternalParse.completed++
          map.Semantic.completed++
          map.Embedding.completed++
        } else if (st === 'failed') {
          map.ExternalParse.errors++
          map.Semantic.errors++
          map.Embedding.errors++
        }
      }
    }

    let totProc = 0
    let totPend = 0
    let totComp = 0
    let totErr = 0
    const rows = Object.entries(map).map(([name, data]) => {
      totProc += data.processing
      totPend += data.pending
      totComp += data.completed
      totErr += data.errors
      return {
        name,
        processing: data.processing,
        pending: data.pending,
        completed: data.completed,
        errors: data.errors,
        total: data.processing + data.pending + data.completed,
      }
    })

    rows.push({
      name: 'TOTAL',
      processing: totProc,
      pending: totPend,
      completed: totComp,
      errors: totErr,
      total: totProc + totPend + totComp,
    })

    return rows
  }, [allTasks])

  const kpiData = React.useMemo(() => {
    const total = allTasks.length
    const completed = allTasks.filter(
      (item) => normalizeTaskStatus(item.status) === 'completed',
    ).length
    const rawRunning = allTasks.filter(
      (item) => normalizeTaskStatus(item.status) === 'running',
    ).length
    const rawPending = allTasks.filter(
      (item) => normalizeTaskStatus(item.status) === 'pending',
    ).length
    const failed = allTasks.filter(
      (item) => normalizeTaskStatus(item.status) === 'failed',
    ).length

    // Reflect API statuses; do not invent pending from an 8-slot running cap.
    const running = rawRunning
    const pending = rawPending

    const successRate = total > 0 ? (completed / total) * 100 : 100

    const avgDurationSec = getAverageTaskDurationSeconds(allTasks)

    const ALL_TASK_TYPES = [
      'add_resource',
      'session_commit',
      'admin_reindex',
      'snapshot_restore_reindex',
      'add_skill',
      'connector_import',
    ]

    const typeCounts: Record<string, number> = {}
    for (const typeKey of ALL_TASK_TYPES) {
      typeCounts[typeKey] = 0
    }
    for (const item of allTasks) {
      if (item.task_type) {
        typeCounts[item.task_type] = (typeCounts[item.task_type] || 0) + 1
      }
    }
    const baseTypeRows = Object.entries(typeCounts)
      .map(([typeKey, count]) => {
        const matchingTasks = allTasks.filter(
          (taskItem) => taskItem.task_type === typeKey,
        )
        const processing = matchingTasks.filter(
          (taskItem) => normalizeTaskStatus(taskItem.status) === 'running',
        ).length
        const pending = matchingTasks.filter(
          (taskItem) => normalizeTaskStatus(taskItem.status) === 'pending',
        ).length
        const completed = matchingTasks.filter(
          (taskItem) => normalizeTaskStatus(taskItem.status) === 'completed',
        ).length
        const errors = matchingTasks.filter(
          (taskItem) => normalizeTaskStatus(taskItem.status) === 'failed',
        ).length
        return {
          name: t(`types.${typeKey}` as any, { defaultValue: typeKey }),
          processing,
          pending,
          completed,
          errors,
          total: count,
        }
      })
      .sort((a, b) => b.total - a.total)

    const typeRows = [
      ...baseTypeRows,
      {
        name: 'TOTAL',
        processing: baseTypeRows.reduce(
          (sum, item) => sum + item.processing,
          0,
        ),
        pending: baseTypeRows.reduce((sum, item) => sum + item.pending, 0),
        completed: baseTypeRows.reduce((sum, item) => sum + item.completed, 0),
        errors: baseTypeRows.reduce((sum, item) => sum + item.errors, 0),
        total: baseTypeRows.reduce((sum, item) => sum + item.total, 0),
      },
    ]

    return {
      total,
      completed,
      running,
      pending,
      failed,
      successRate,
      avgDurationSec,
      typeRows,
    }
  }, [allTasks, t])

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <PageHeader
        eyebrow={t('description')}
        title={t('title')}
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={tasksQuery.isFetching}
            onClick={() => void tasksQuery.refetch()}
          >
            <RefreshCwIcon
              className={cn(
                'size-3.5',
                tasksQuery.isFetching && 'animate-spin',
              )}
            />
            {t('refresh')}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('labels.successRate')}
          value={`${kpiData.successRate.toFixed(1)}%`}
          hint={t('labels.taskSummary', {
            count: kpiData.total,
            failed: kpiData.failed,
          })}
        />
        <StatCard
          label={t('labels.avgDuration')}
          value={
            kpiData.avgDurationSec === undefined
              ? '—'
              : formatDurationString(Math.floor(kpiData.avgDurationSec))
          }
          hint={t('labels.avgProcessingTime')}
        />
        <StatCard
          label={t('labels.totalTasks')}
          value={kpiData.total}
          hint={t('labels.completedTasks', { count: kpiData.completed })}
        />
        <StatCard
          tone="ink"
          label={t('labels.activePending')}
          value={`${kpiData.running} / ${kpiData.pending}`}
          hint={t(
            kpiData.running + kpiData.pending > 0
              ? 'labels.runningPending'
              : 'labels.idle',
          )}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <QueueStatusCard
          title={t('labels.taskQueueStatus')}
          customRows={kpiData.typeRows}
        />
        <QueueStatusCard
          title={t('labels.processQueueStatus')}
          customRows={queueRows}
        />
      </div>

      <section className="rounded-3xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="pane-title mr-3">{t('listTitle')}</h2>
          <Select
            value={taskType}
            onValueChange={(value) => {
              setTaskType(value as TaskTypeFilter)
              setPage(1)
            }}
          >
            <SelectTrigger className="min-w-36" aria-label={t('filters.type')}>
              <SelectValue>
                {taskType === 'all'
                  ? t('filters.allTypes')
                  : t(`types.${taskType}`)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('filters.allTypes')}</SelectItem>
              {TASK_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`types.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as TaskStatusFilter)
              setPage(1)
            }}
          >
            <SelectTrigger
              className="min-w-36"
              aria-label={t('filters.status')}
            >
              <SelectValue>
                {statusFilter === 'all'
                  ? t('filters.allStatuses')
                  : t(`status.${statusFilter}`)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('filters.allStatuses')}</SelectItem>
              {TASK_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`status.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            aria-pressed={dedupByResource}
            className={cn(
              'font-normal',
              dedupByResource &&
                'border-brand-foreground bg-brand text-brand-foreground hover:bg-brand/85 hover:text-brand-foreground',
            )}
            onClick={() => setDedupByResource((prev) => !prev)}
          >
            <LayersIcon className="size-3.5" />
            {t('labels.latestPerResource')}
          </Button>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setTaskType('all')
                setStatusFilter('all')
                setPage(1)
              }}
            >
              {t('filters.clear')}
            </Button>
          ) : null}
        </div>

        {tasksQuery.isLoading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircleIcon className="size-4 animate-spin" />
            {t('loading')}
          </div>
        ) : tasksQuery.isError || tasks.length === 0 ? (
          <div className="mt-4 flex min-h-56 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-dash px-6 text-center">
            <p className="pane-title">
              {t(
                tasksQuery.isError
                  ? 'loadFailed'
                  : hasActiveFilters
                    ? 'emptyFiltered'
                    : 'empty',
              )}
            </p>
            <p className="max-w-xl text-[13px] text-body">
              {tasksQuery.isError
                ? tasksQuery.error instanceof Error
                  ? tasksQuery.error.message
                  : String(tasksQuery.error)
                : t(
                    hasActiveFilters
                      ? 'emptyFilteredDescription'
                      : 'emptyDescription',
                  )}
            </p>
          </div>
        ) : (
          <>
            <div className="mt-2 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('table.task')}</TableHead>
                    <TableHead>{t('table.type')}</TableHead>
                    <TableHead>{t('table.resource')}</TableHead>
                    <TableHead>{t('labels.queuePipeline')}</TableHead>
                    <TableHead>{t('table.status')}</TableHead>
                    <TableHead
                      className="text-right"
                      title={t('labels.processingDurationHelp')}
                    >
                      {t('labels.timing')}
                    </TableHead>
                    <TableHead className="text-right">
                      {t('table.createdAt')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((task, index) => {
                    const taskId = task.task_id
                    return (
                      <TableRow
                        key={taskId || String(index)}
                        tabIndex={taskId ? 0 : undefined}
                        aria-label={
                          taskId ? t('detail.openLabel', { taskId }) : undefined
                        }
                        className={cn(
                          taskId &&
                            'cursor-pointer outline-none hover:bg-muted/35 focus-visible:bg-muted/35 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset',
                        )}
                        onClick={() => {
                          if (taskId) {
                            if (task.task_type === 'compile') {
                              void navigate({
                                to: '/compile/tasks/$taskId',
                                params: { taskId },
                              })
                            } else setSelectedTaskId(taskId)
                          }
                        }}
                        onKeyDown={(event) => {
                          if (
                            taskId &&
                            (event.key === 'Enter' || event.key === ' ')
                          ) {
                            event.preventDefault()
                            if (task.task_type === 'compile') {
                              void navigate({
                                to: '/compile/tasks/$taskId',
                                params: { taskId },
                              })
                            } else setSelectedTaskId(taskId)
                          }
                        }}
                      >
                        <TableCell className="h-[60px] font-mono text-[12.5px] whitespace-nowrap">
                          {taskId ? (
                            <span title={taskId}>
                              {taskId.length > 14 ? (
                                <>
                                  {taskId.slice(0, 8)}
                                  <span className="text-faint">
                                    …{taskId.slice(-4)}
                                  </span>
                                </>
                              ) : (
                                taskId
                              )}
                            </span>
                          ) : (
                            `#${pageOffset + index + 1}`
                          )}
                        </TableCell>
                        <TableCell className="text-[13px] whitespace-nowrap">
                          {task.task_type
                            ? t(`types.${task.task_type}`, {
                                defaultValue: task.task_type,
                              })
                            : '-'}
                        </TableCell>
                        <TableCell
                          className="max-w-[300px] truncate font-mono text-[12.5px] text-body"
                          title={task.resource_id ?? undefined}
                        >
                          {task.resource_id || '-'}
                        </TableCell>
                        <TableCell>{renderPipeline(task)}</TableCell>
                        <TableCell>{renderStatus(task)}</TableCell>
                        <TableCell className="text-right font-mono text-[12.5px] whitespace-nowrap tabular-nums">
                          <div>
                            {task.status === 'pending' &&
                            (task.processing_seconds == null ||
                              task.processing_seconds === 0)
                              ? t('labels.processingNotStarted')
                              : (formatTaskProcessingDuration(task) ??
                                t('labels.timingUnavailable'))}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {t('labels.totalDuration')}{' '}
                            <span>{formatTaskDuration(task)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-[12.5px] whitespace-nowrap text-body">
                          {formatCreated(task)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            <Pager
              page={page}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              total={allTasks.length}
              note={t('pagination.scope', { limit: MAX_TASKS })}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </>
        )}
      </section>

      <TaskDetailSheet
        identityScopeKey={identityScopeKey}
        open={Boolean(selectedTaskId)}
        taskId={selectedTaskId}
        onOpenChange={(open) => {
          if (!open) setSelectedTaskId(null)
        }}
      />
    </div>
  )
}
