import type { ReactNode } from 'react'

import { cn } from '#/shared/lib/utils'

/** Page title with a mono caption above it and controls on the right. */
export function PageHeader({
  actions,
  eyebrow,
  title,
}: {
  actions?: ReactNode
  eyebrow: ReactNode
  title: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page-title mt-2">{title}</h1>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-3">{actions}</div>
      ) : null}
    </header>
  )
}

/** One headline figure. The ink tone marks the figure to look at first. */
export function StatCard({
  className,
  hint,
  label,
  tone = 'paper',
  value,
}: {
  className?: string
  hint?: ReactNode
  label: string
  tone?: 'ink' | 'paper'
  value: ReactNode
}) {
  const ink = tone === 'ink'
  return (
    <div
      className={cn(
        'rounded-2xl border px-[22px] py-[18px]',
        ink ? 'border-ink bg-ink' : 'border-border bg-card',
        className,
      )}
    >
      <p className={cn('eyebrow text-[11px]', ink && 'text-ink-muted')}>
        {label}
      </p>
      <p
        className={cn(
          'figure-num mt-2 text-4xl leading-[1.1] tabular-nums',
          ink && 'text-brand',
        )}
      >
        {value}
      </p>
      {hint ? (
        <p
          className={cn(
            'mt-1.5 text-[12.5px] leading-snug',
            ink ? 'text-ink-muted' : 'text-muted-foreground',
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const STATUS_TONES = {
  bad: { dot: 'bg-destructive', text: 'text-destructive' },
  good: { dot: 'bg-success-dot', text: 'text-success' },
  idle: { dot: 'bg-faint', text: 'text-muted-foreground' },
  info: { dot: 'bg-info', text: 'text-info' },
  warn: { dot: 'bg-warning', text: 'text-warning' },
} as const

export type StatusTone = keyof typeof STATUS_TONES

/** A coloured dot and its word; the word carries the meaning. */
export function StatusDot({
  children,
  className,
  tone,
}: {
  children: ReactNode
  className?: string
  tone: StatusTone
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap',
        STATUS_TONES[tone].text,
        className,
      )}
    >
      <span
        className={cn(
          'size-[7px] shrink-0 rounded-full',
          STATUS_TONES[tone].dot,
        )}
      />
      {children}
    </span>
  )
}
