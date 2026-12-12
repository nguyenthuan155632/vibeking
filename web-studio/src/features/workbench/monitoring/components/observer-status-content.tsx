import * as React from 'react'
import { useTranslation } from 'react-i18next'

import { localizeObserverStatusBlocks } from '#/features/workbench/monitoring/lib/localize-observer-status'
import { parseObserverStatus } from '#/features/workbench/monitoring/lib/parse-status'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/shared/ui/table'

export function ObserverStatusContent({ status }: { status: string }) {
  const { t } = useTranslation('monitoringPage')
  const blocks = React.useMemo(
    () => localizeObserverStatusBlocks(parseObserverStatus(status), t),
    [status, t],
  )

  if (blocks.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('detail.noData')}</p>
  }

  return (
    <div className="grid gap-4">
      {blocks.map((block, blockIndex) =>
        block.kind === 'text' ? (
          <p
            key={`${block.value}-${blockIndex}`}
            className="rounded-xl border border-dashed border-dash px-4 py-3 text-[13px] text-body"
          >
            {block.value}
          </p>
        ) : (
          <div key={`table-${blockIndex}`} className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {block.headers.map((header, headerIndex) => (
                    <TableHead
                      key={`${header}-${headerIndex}`}
                      className="whitespace-nowrap"
                    >
                      {header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {block.rows.map((row, rowIndex) => (
                  <TableRow key={`row-${rowIndex}`}>
                    {row.map((cell, cellIndex) => (
                      <TableCell
                        key={`${cell}-${cellIndex}`}
                        className="whitespace-nowrap font-mono text-xs"
                      >
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ),
      )}
    </div>
  )
}
