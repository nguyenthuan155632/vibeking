import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'

import { formatNumber } from '#/features/workbench/home/lib/format'
import { cn } from '#/shared/lib/utils'

export function Panel({
  children,
  className,
  tone = 'paper',
}: {
  children: ReactNode
  className?: string
  tone?: 'ink' | 'paper'
}) {
  return (
    <section
      className={cn(
        'animate-home-panel-in rounded-3xl px-5 py-6 sm:px-7',
        tone === 'ink'
          ? 'bg-ink text-ink-foreground'
          : 'border border-border bg-card',
        className,
      )}
    >
      {children}
    </section>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-24 items-center justify-center rounded-xl border border-dashed border-dash px-4 text-center text-[13px] text-body">
      {children}
    </div>
  )
}

const COUNT_UP_MS = 700

/** A figure that counts from its previous value to the new one. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const previous = useRef(0)

  useEffect(() => {
    const el = ref.current
    const from = previous.current
    previous.current = value
    if (!el) return
    if (
      from === value ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      el.textContent = formatNumber(value)
      return
    }
    const startedAt = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / COUNT_UP_MS)
      const eased = 1 - Math.pow(1 - progress, 3)
      el.textContent = formatNumber(Math.round(from + (value - from) * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span ref={ref}>{formatNumber(value)}</span>
}
