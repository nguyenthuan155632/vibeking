import {
  ChevronRightIcon,
  ClipboardListIcon,
  FileTextIcon,
  FolderIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCcwIcon,
  SearchIcon,
} from 'lucide-react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { useVibeFsList } from '#/features/workbench/resources/hooks/vibe-fm'
import type { VibeFsEntry } from '#/shared/types/vibe-fs'
import { cn } from '#/shared/lib/utils'
import { Button } from '#/shared/ui/button'

import { ROOT_URI } from '#/features/workbench/filesystem/lib/constants'
import {
  sortTreeEntries,
  visibleContextEntries,
} from '#/features/workbench/filesystem/lib/utils'

const TREE_INDENT_WIDTH = 18
const TREE_ROW_PADDING = 6
const TREE_GUIDE_OFFSET = 8
const TREE_CHILD_CONTENT_OFFSET = 26
const TREE_CONTROL_SIZE = 16
const TREE_CONTROL_GAP = 6

export function ContextExplorerHeader({
  activeTaskCount,
  hasActiveTasks,
  hasTasks,
  isRefreshing,
  isRefreshingTasks,
  onAddResource,
  onOpenProcessingTasks,
  onOpenSearch,
  onRefresh,
}: {
  activeTaskCount: number
  hasActiveTasks: boolean
  hasTasks: boolean
  isRefreshing: boolean
  isRefreshingTasks: boolean
  onAddResource?: () => void
  onOpenProcessingTasks: () => void
  onOpenSearch: () => void
  onRefresh: () => void
}) {
  const { t } = useTranslation(['filesystem', 'resources'])
  const showProcessingTasks = hasTasks || isRefreshingTasks

  return (
    <div className="border-b border-hairline px-3 pt-3.5 pb-3">
      <div className="flex items-center gap-1 pl-1.5">
        <h1 className="pane-title min-w-0 flex-1 truncate">
          {t('explorer.title')}
        </h1>
        {showProcessingTasks ? (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="relative"
            title={t('processingTasks.title', { ns: 'resources' })}
            onClick={onOpenProcessingTasks}
          >
            <ClipboardListIcon
              className={cn(
                'size-4',
                (hasActiveTasks || isRefreshingTasks) && 'text-info',
              )}
            />
            {activeTaskCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] leading-none text-brand-foreground">
                {activeTaskCount}
              </span>
            ) : null}
          </Button>
        ) : null}
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          title={t('explorer.search')}
          onClick={onOpenSearch}
        >
          <SearchIcon className="size-4" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          title={t('explorer.refresh')}
          onClick={onRefresh}
        >
          <RefreshCcwIcon
            className={cn('size-4', isRefreshing && 'animate-spin')}
          />
        </Button>
      </div>
      {onAddResource ? (
        <Button type="button" className="mt-3 w-full" onClick={onAddResource}>
          <PlusIcon className="size-4" />
          {t('explorer.addResource')}
        </Button>
      ) : null}
    </div>
  )
}

const NAMESPACE_DESCRIPTION_KEYS: Partial<
  Record<
    string,
    | 'explorer.namespaces.agent'
    | 'explorer.namespaces.resources'
    | 'explorer.namespaces.system'
    | 'explorer.namespaces.user'
  >
> = {
  agent: 'explorer.namespaces.agent',
  resources: 'explorer.namespaces.resources',
  system: 'explorer.namespaces.system',
  user: 'explorer.namespaces.user',
} as const

const NAMESPACE_ORDER: Partial<Record<string, number>> = {
  user: 0,
  resources: 1,
  agent: 2,
}

export function ContextTree({
  currentUri,
  expandedKeys,
  onExpandedKeysChange,
  onSelectDirectory,
  onSelectFile,
  selectedFileUri,
  rootUri = ROOT_URI,
}: {
  currentUri: string
  expandedKeys: Set<string>
  onExpandedKeysChange: (next: Set<string>) => void
  onSelectDirectory: (entry: VibeFsEntry) => void
  onSelectFile: (entry: VibeFsEntry) => void
  selectedFileUri?: string | null
  rootUri?: string
}) {
  const { t } = useTranslation('filesystem')
  const rootQuery = useVibeFsList(rootUri, {
    output: 'agent',
    showAllHidden: true,
    nodeLimit: 200,
    sortBy: 'name',
    sortOrder: 'asc',
  })
  const namespaces = useMemo(
    () =>
      [...visibleContextEntries(rootQuery.data?.entries ?? [])].sort(
        (left, right) => {
          const leftOrder =
            NAMESPACE_ORDER[left.name.toLowerCase()] ?? Number.POSITIVE_INFINITY
          const rightOrder =
            NAMESPACE_ORDER[right.name.toLowerCase()] ??
            Number.POSITIVE_INFINITY
          return leftOrder - rightOrder || left.name.localeCompare(right.name)
        },
      ),
    [rootQuery.data?.entries],
  )

  return (
    <div className="h-full overflow-auto px-2 py-2.5 font-mono">
      {rootQuery.isLoading ? (
        <div className="flex h-7 items-center gap-2 px-1.5 text-xs text-muted-foreground">
          <Loader2Icon className="size-3 animate-spin" />
          {t('explorer.loading')}
        </div>
      ) : rootQuery.isError ? (
        <div className="px-1.5 text-xs leading-7 text-destructive">
          {t('dirBrowser.error', { ns: 'resources' })}
        </div>
      ) : namespaces.length === 0 ? (
        <div className="px-1.5 text-xs leading-7 text-muted-foreground/60">
          {t('explorer.empty')}
        </div>
      ) : (
        <ul
          role="list"
          aria-label={t('explorer.title')}
          className="m-0 min-w-0 list-none p-0"
        >
          {namespaces.map((entry) => {
            const normalizedName = entry.name.toLowerCase()
            const descriptionKey = NAMESPACE_DESCRIPTION_KEYS[normalizedName]

            return (
              <ContextTreeNode
                key={entry.uri}
                currentUri={currentUri}
                entry={{
                  ...entry,
                  name: entry.name,
                  abstract: descriptionKey ? t(descriptionKey) : entry.abstract,
                }}
                expandedKeys={expandedKeys}
                level={0}
                onExpandedKeysChange={onExpandedKeysChange}
                onSelectDirectory={onSelectDirectory}
                onSelectFile={onSelectFile}
                selectedFileUri={selectedFileUri}
              />
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function FilesystemResizeHandle({
  active,
  label,
  onPointerDown,
}: {
  active: boolean
  label: string
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
}) {
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      data-active={active}
      className="group hidden w-3 shrink-0 cursor-col-resize touch-none items-center justify-center lg:flex"
      onPointerDown={onPointerDown}
    >
      <span className="h-12 w-1 rounded-full bg-transparent transition-colors group-hover:bg-dash group-data-[active=true]:bg-foreground" />
    </div>
  )
}

export function ContextTreeNode({
  currentUri,
  entry,
  expandedKeys,
  level,
  onExpandedKeysChange,
  onSelectDirectory,
  onSelectFile,
  selectedFileUri,
}: {
  currentUri: string
  entry: VibeFsEntry
  expandedKeys: Set<string>
  level: number
  onExpandedKeysChange: (next: Set<string>) => void
  onSelectDirectory: (entry: VibeFsEntry) => void
  onSelectFile: (entry: VibeFsEntry) => void
  selectedFileUri?: string | null
}) {
  const { t } = useTranslation('filesystem')
  const isOpen = expandedKeys.has(entry.uri)
  const isFileSelected = !entry.isDir && selectedFileUri === entry.uri
  const isDirSelected =
    entry.isDir && currentUri === entry.uri && !selectedFileUri
  const isSelected = isDirSelected || isFileSelected
  const namespaceHint = level === 0 ? entry.abstract : ''
  const rowRef = useRef<HTMLDivElement>(null)
  const disclosureLabel = entry.isDir
    ? t(isOpen ? 'explorer.collapseDirectory' : 'explorer.expandDirectory', {
        name: entry.name,
      })
    : ''
  const shouldLoadChildren = entry.isDir && isOpen
  const listQuery = useVibeFsList(
    entry.uri,
    {
      output: 'agent',
      showAllHidden: true,
      nodeLimit: 200,
    },
    shouldLoadChildren,
  )
  const children = useMemo(
    () => sortTreeEntries(visibleContextEntries(listQuery.data?.entries ?? [])),
    [listQuery.data?.entries],
  )

  const isEmpty = isOpen && listQuery.isSuccess && children.length === 0

  useEffect(() => {
    if (!isSelected) return

    window.requestAnimationFrame(() => {
      rowRef.current?.scrollIntoView({
        block: 'center',
        inline: 'nearest',
      })
    })
  }, [entry.uri, isSelected])

  const toggle = useCallback(() => {
    if (!entry.isDir) return
    const next = new Set(expandedKeys)
    if (isOpen) next.delete(entry.uri)
    else next.add(entry.uri)
    onExpandedKeysChange(next)
  }, [entry.isDir, entry.uri, expandedKeys, isOpen, onExpandedKeysChange])

  const select = useCallback(() => {
    if (entry.isDir) {
      onSelectDirectory(entry)
      if (!isOpen || isSelected) {
        toggle()
      }
    } else {
      onSelectFile(entry)
    }
  }, [entry, isOpen, isSelected, onSelectDirectory, onSelectFile, toggle])

  return (
    <li className="relative min-w-0 list-none">
      <TreeIndentGuides level={level} />
      <div
        ref={rowRef}
        className={cn(
          'group relative z-10 h-8 select-none rounded-md text-[13px]',
          isSelected
            ? 'bg-accent text-foreground'
            : isEmpty
              ? 'text-faint hover:bg-muted'
              : 'text-foreground hover:bg-muted',
        )}
      >
        {entry.isDir ? (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={disclosureLabel}
            title={disclosureLabel}
            className="absolute top-1/2 z-20 inline-flex size-4 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors group-hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            style={{ left: treeRowPadding(level) }}
            onClick={toggle}
          >
            <ChevronRightIcon
              aria-hidden="true"
              className={cn(
                'size-3 transition-transform',
                isOpen && 'rotate-90',
              )}
            />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={entry.name}
          aria-current={isSelected ? 'location' : undefined}
          className="absolute inset-0 z-10 flex min-w-0 cursor-pointer items-center gap-2 rounded-md pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          style={{ paddingLeft: treeSelectionPadding(level, entry.isDir) }}
          onClick={select}
        >
          {!entry.isDir ? (
            <span aria-hidden="true" className="size-4 shrink-0" />
          ) : null}
          {entry.isDir ? (
            <FolderIcon
              strokeWidth={1.6}
              aria-hidden="true"
              className={cn(
                'size-4 shrink-0',
                isEmpty ? 'text-faint' : 'text-body',
              )}
            />
          ) : (
            <FileTextIcon
              strokeWidth={1.6}
              aria-hidden="true"
              className="size-4 shrink-0 text-body"
            />
          )}
          <span
            className={cn(
              'truncate',
              namespaceHint ? 'shrink-0' : 'min-w-0 flex-1',
            )}
          >
            {entry.name}
          </span>
          {namespaceHint ? (
            <span className="min-w-0 flex-1 truncate font-sans text-xs text-muted-foreground">
              {namespaceHint}
            </span>
          ) : null}
          {entry.name === '_abstract.md' ? (
            <span className="shrink-0 rounded bg-muted px-1 font-sans text-[10px] text-muted-foreground">
              {t('explorer.abstractLevel')}
            </span>
          ) : entry.name === '_overview.md' ? (
            <span className="shrink-0 rounded bg-muted px-1 font-sans text-[10px] text-muted-foreground">
              {t('explorer.overviewLevel')}
            </span>
          ) : null}
          {isEmpty ? (
            <span className="shrink-0 rounded-sm border border-dashed border-dash px-1.5 py-px font-sans text-[11px] leading-[1.3] text-muted-foreground">
              {t('explorer.empty')}
            </span>
          ) : null}
        </button>
      </div>

      {entry.isDir && isOpen ? (
        listQuery.isLoading ? (
          <div
            className="relative flex h-7 items-center gap-2 px-1.5 text-xs text-muted-foreground"
            style={{ paddingLeft: treeChildContentPadding(level) }}
          >
            <TreeIndentGuides level={level + 1} />
            <Loader2Icon className="size-3 animate-spin" />
            {t('explorer.loading')}
          </div>
        ) : children.length > 0 ? (
          <ul role="list" className="m-0 min-w-0 list-none p-0">
            {children.map((child) => (
              <ContextTreeNode
                key={child.uri}
                currentUri={currentUri}
                entry={child}
                expandedKeys={expandedKeys}
                level={level + 1}
                onExpandedKeysChange={onExpandedKeysChange}
                onSelectDirectory={onSelectDirectory}
                onSelectFile={onSelectFile}
                selectedFileUri={selectedFileUri}
              />
            ))}
          </ul>
        ) : null
      ) : null}
    </li>
  )
}

export function TreeIndentGuides({ level }: { level: number }) {
  if (level <= 0) return null

  return (
    <div className="pointer-events-none absolute inset-y-0 left-0 right-0 z-0">
      {Array.from({ length: level }, (_, index) => (
        <span
          key={index}
          className="absolute bottom-0 top-0 w-px bg-hairline"
          style={{ left: treeGuideLeft(index) }}
        />
      ))}
    </div>
  )
}

export function treeGuideLeft(index: number): string {
  return `${TREE_ROW_PADDING + index * TREE_INDENT_WIDTH + TREE_GUIDE_OFFSET}px`
}

export function treeRowPadding(level: number): string {
  return `${level * TREE_INDENT_WIDTH + TREE_ROW_PADDING}px`
}

function treeSelectionPadding(level: number, hasDisclosure: boolean): string {
  const disclosureOffset = hasDisclosure
    ? TREE_CONTROL_SIZE + TREE_CONTROL_GAP
    : 0
  return `${level * TREE_INDENT_WIDTH + TREE_ROW_PADDING + disclosureOffset}px`
}

export function treeChildContentPadding(level: number): string {
  return `${(level + 1) * TREE_INDENT_WIDTH + TREE_CHILD_CONTENT_OFFSET}px`
}
