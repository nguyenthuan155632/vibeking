import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { formatNumber } from '#/i18n/format'
import { cn } from '#/shared/lib/utils'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '#/shared/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/shared/ui/select'

/** Page numbers to offer: the ones around the current page, and the last. */
export function pageWindow(page: number, pageCount: number): number[] {
  const start = Math.max(1, Math.min(page - 1, pageCount - 2))
  const pages = [start, start + 1, start + 2].filter(
    (item) => item <= pageCount,
  )
  return pages.includes(pageCount) ? pages : [...pages, pageCount]
}

/** Footer of a paged table: range, page size and page links. */
export function Pager({
  note,
  onPageChange,
  onPageSizeChange,
  page,
  pageSize,
  pageSizeOptions,
  total,
}: {
  note?: ReactNode
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  page: number
  pageSize: number
  pageSizeOptions: readonly number[]
  total: number
}) {
  const { t } = useTranslation('common')
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const pages = pageWindow(page, pageCount)
  const step = (target: number) => ({
    'aria-disabled': target < 1 || target > pageCount,
    className: cn(
      (target < 1 || target > pageCount) && 'pointer-events-none opacity-50',
    ),
    href: '#',
    onClick: (event: React.MouseEvent) => {
      event.preventDefault()
      if (target >= 1 && target <= pageCount) onPageChange(target)
    },
  })

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-mono text-xs text-body">
          {t('ui.pageRange', {
            from: formatNumber(total === 0 ? 0 : (page - 1) * pageSize + 1),
            to: formatNumber(Math.min(total, page * pageSize)),
            total: formatNumber(total),
          })}
        </p>
        <Select
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        >
          <SelectTrigger className="min-w-32" aria-label={t('ui.pageSize')}>
            <SelectValue>{t('ui.perPage', { count: pageSize })}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {pageSizeOptions.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {t('ui.perPage', { count: option })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      </div>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious {...step(page - 1)} />
          </PaginationItem>
          {pages.map((item, index) => (
            <PaginationItem key={item} className="flex items-center gap-1">
              {index > 0 && item - pages[index - 1] > 1 ? (
                <PaginationEllipsis />
              ) : null}
              <PaginationLink {...step(item)} isActive={item === page}>
                {item}
              </PaginationLink>
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext {...step(page + 1)} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
