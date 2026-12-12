import { useTranslation } from 'react-i18next'

import { useVibeFsList } from '#/features/workbench/resources/hooks/vibe-fm'
import { formatSize, normalizeDirUri } from '#/shared/lib/vibe-fs'
import type { VibeFsEntry } from '#/shared/types/vibe-fs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/shared/ui/table'

const ROOT = 'vibe://'

/** Summary without its Markdown heading; empty while none is written yet. */
function plainSummary(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^\s*(#|\[Directory abstract)/.test(line))
    .join(' ')
    .trim()
}

/** Large name of the folder with a caption for what it is. */
export function DirectoryTitle({ directory }: { directory: VibeFsEntry }) {
  const { t } = useTranslation('resources')
  const isRoot = normalizeDirUri(directory.uri) === ROOT
  return (
    <header>
      <p className="eyebrow">
        {t(isRoot ? 'directoryListing.root' : 'directoryListing.folder')}
      </p>
      <h1 className="page-title mt-2.5 wrap-anywhere">
        {isRoot ? ROOT : directory.name}
      </h1>
    </header>
  )
}

/** What the folder holds, one row per file or folder. */
export function DirectoryListing({
  directory,
  onNavigate,
}: {
  directory: VibeFsEntry
  onNavigate?: (uri: string) => void
}) {
  const { t } = useTranslation(['resources', 'filesystem'])
  const isRoot = normalizeDirUri(directory.uri) === ROOT
  const describe = (entry: VibeFsEntry) =>
    isRoot
      ? t(`explorer.namespaces.${entry.name}`, {
          defaultValue: '',
          ns: 'filesystem',
        })
      : plainSummary(entry.abstract)
  const listQuery = useVibeFsList(directory.uri, {
    output: 'agent',
    showAllHidden: true,
    nodeLimit: 200,
  })
  const entries = [...(listQuery.data?.entries ?? [])]
    .filter((entry) => !entry.name.startsWith('.'))
    .sort(
      (left, right) =>
        Number(right.isDir) - Number(left.isDir) ||
        left.name.localeCompare(right.name),
    )

  if (listQuery.isLoading || listQuery.isError || entries.length === 0) {
    return (
      <p className="text-[13.5px] text-body">
        {t(
          listQuery.isLoading
            ? 'directoryListing.loading'
            : listQuery.isError
              ? 'directoryListing.failed'
              : 'directoryListing.empty',
        )}
      </p>
    )
  }

  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-2/5 pl-0">
            {t('directoryListing.name')}
          </TableHead>
          <TableHead>{t('directoryListing.description')}</TableHead>
          <TableHead className="w-24 pr-0 text-right">
            {t('directoryListing.size')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.uri} className="hover:bg-transparent">
            <TableCell className="h-11 py-1.5 pl-0 font-mono text-[13px]">
              <button
                type="button"
                title={entry.name}
                className="block max-w-full truncate rounded-sm text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onNavigate?.(entry.uri)}
              >
                {entry.name}
              </button>
            </TableCell>
            <TableCell className="py-1.5 text-[13px] whitespace-normal text-body">
              <span className="line-clamp-2">{describe(entry) || '—'}</span>
            </TableCell>
            <TableCell className="py-1.5 pr-0 text-right font-mono text-xs text-muted-foreground">
              {entry.isDir
                ? t('directoryListing.folder')
                : formatSize(entry.sizeBytes ?? entry.size, { fallback: '—' })}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
