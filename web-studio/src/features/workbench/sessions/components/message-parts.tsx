import { cjk } from '@streamdown/cjk'
import { code } from '@streamdown/code'
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  FileTextIcon,
  LoaderIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Streamdown } from 'streamdown'

import { cn } from '#/shared/lib/utils'
import { cleanVibeUri, VIBE_URI_RE } from '#/shared/lib/vibe-uri'

const plugins = { code, cjk }
const TOOL_REF_PAGE_SIZE = 5

// ---------------------------------------------------------------------------
// MarkdownContent
// ---------------------------------------------------------------------------

interface MarkdownContentProps {
  content: string
  isStreaming?: boolean
}

export function MarkdownContent({
  content,
  isStreaming,
}: MarkdownContentProps) {
  if (!content) return null

  return (
    <div
      className={cn(
        'chat-markdown prose prose-sm dark:prose-invert max-w-none text-[15px] text-foreground',
        'prose-pre:text-foreground prose-pre:bg-transparent',
        // Headings
        'prose-headings:font-heading prose-headings:font-semibold prose-headings:tracking-[-0.02em]',
        'prose-h1:text-2xl prose-h2:text-xl prose-h3:text-[17px]',
        'prose-h1:mt-6 prose-h1:mb-3 prose-h2:mt-5 prose-h2:mb-2 prose-h3:mt-4 prose-h3:mb-2',
        'first:prose-headings:mt-0',
        // Paragraphs
        'prose-p:leading-[1.7] prose-p:my-3',
        // Links
        'prose-a:text-info prose-a:underline prose-a:underline-offset-2 prose-a:font-normal',
        // Lists
        'prose-li:my-1 prose-li:leading-[1.7]',
        // Code inline
        'prose-code:before:content-none prose-code:after:content-none',
        'prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:text-[13px] prose-code:font-normal',
        // Blockquote
        'prose-blockquote:border-l-brand prose-blockquote:bg-subtle prose-blockquote:rounded-r-lg prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:not-italic',
        // HR
        'prose-hr:border-border',
        // Strong
        'prose-strong:font-semibold',
      )}
    >
      <Streamdown plugins={plugins} isAnimating={isStreaming}>
        {content}
      </Streamdown>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ReasoningBlock
// ---------------------------------------------------------------------------

interface ReasoningBlockProps {
  reasoning: string
  isRunning: boolean
}

export function ReasoningBlock({ reasoning, isRunning }: ReasoningBlockProps) {
  const { t } = useTranslation('sessions')

  if (!reasoning) return null

  return (
    <details className="group/reasoning mb-3" open={isRunning}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md px-1 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 select-none [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 transition-transform duration-200 group-open/reasoning:rotate-90 motion-reduce:transition-none" />
        {isRunning && (
          <LoaderIcon className="size-3 animate-spin motion-reduce:animate-none" />
        )}
        <span>{isRunning ? t('chat.thinking') : t('chat.reasoning')}</span>
      </summary>
      <div className="ml-[7px] mt-1 border-l border-border py-1 pl-4 text-[13px] leading-6 text-body whitespace-pre-wrap">
        {reasoning}
      </div>
    </details>
  )
}

export function IterationDivider({ iteration }: { iteration: number }) {
  const { t } = useTranslation('sessions')

  return (
    <div className="my-3 flex items-center gap-2 text-[11px] text-muted-foreground">
      <span className="h-px flex-1 bg-hairline" />
      <span className="rounded-full bg-muted/50 px-2 py-0.5 font-medium">
        {t('chat.iteration', { count: iteration })}
      </span>
      <span className="h-px flex-1 bg-hairline" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// ToolCallBlock
// ---------------------------------------------------------------------------

interface ToolCallBlockProps {
  toolName: string
  args?: Record<string, unknown>
  result?: string
  isError?: boolean
  isRunning: boolean
  onResourceClick?: (uri: string) => void
}

export function ToolCallBlock({
  toolName,
  args,
  result,
  isError,
  isRunning,
  onResourceClick,
}: ToolCallBlockProps) {
  const { t } = useTranslation('sessions')
  const refs = useMemo(() => extractVibeUris(result), [result])
  const [visibleRefCount, setVisibleRefCount] = useState(TOOL_REF_PAGE_SIZE)
  const visibleRefs = refs.slice(0, visibleRefCount)
  const hiddenRefCount = Math.max(0, refs.length - visibleRefs.length)

  useEffect(() => {
    setVisibleRefCount(TOOL_REF_PAGE_SIZE)
  }, [result])

  return (
    <details
      className="group/tool my-3 rounded-xl border border-border bg-card [&+&]:-mt-3 [&+&]:rounded-t-none [&+&]:border-t-hairline [&:has(+&)]:rounded-b-none [&:has(+&)]:border-b-0"
      open={isRunning}
    >
      <summary className="flex min-h-[42px] w-full cursor-pointer list-none items-center gap-2.5 rounded-[inherit] px-3.5 py-2 text-xs outline-none select-none hover:bg-subtle focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-open/tool:rotate-90 motion-reduce:transition-none" />
        <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 font-mono">
          {toolName}
        </span>
        {args && Object.keys(args).length > 0 ? (
          <span className="min-w-0 truncate font-mono text-muted-foreground">
            [{Object.keys(args).join(', ')}]
          </span>
        ) : null}
        <span
          className={cn(
            'ml-auto inline-flex shrink-0 items-center gap-1.5',
            isRunning
              ? 'text-muted-foreground'
              : isError
                ? 'text-destructive'
                : 'text-success',
          )}
        >
          <ToolStatusIcon isRunning={isRunning} isError={isError} />
          {isRunning
            ? t('chat.toolStatus.running')
            : isError
              ? t('chat.toolStatus.failed')
              : t('chat.toolStatus.completed')}
        </span>
      </summary>
      <div className="space-y-3 border-t border-hairline px-3.5 py-3">
        {args && Object.keys(args).length > 0 && (
          <div>
            <div className="eyebrow mb-1.5 text-[11px]">
              {t('chat.toolInput')}
            </div>
            <pre className="overflow-x-auto rounded-md bg-subtle p-2.5 text-xs leading-relaxed">
              {JSON.stringify(args, null, 2)}
            </pre>
          </div>
        )}
        {result !== undefined && (
          <div>
            <div className="eyebrow mb-1.5 text-[11px]">
              {t('chat.toolResult')}
            </div>
            <pre
              className={cn(
                'max-h-48 overflow-x-auto overflow-y-auto rounded-md p-2.5 text-xs leading-relaxed',
                isError ? 'bg-destructive/10 text-destructive' : 'bg-subtle',
              )}
            >
              {result}
            </pre>
            {refs.length > 0 && onResourceClick ? (
              <div className="mt-2 grid gap-1.5">
                {visibleRefs.map((uri) => (
                  <button
                    key={uri}
                    type="button"
                    className="flex min-w-0 items-center gap-2 rounded-md border bg-card px-2 py-1.5 text-left transition-colors hover:border-foreground"
                    onClick={() => onResourceClick(uri)}
                  >
                    <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
                      {uri}
                    </span>
                  </button>
                ))}
                {hiddenRefCount > 0 ? (
                  <button
                    type="button"
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-dashed bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground"
                    onClick={() =>
                      setVisibleRefCount((count) => count + TOOL_REF_PAGE_SIZE)
                    }
                  >
                    <ChevronDownIcon className="size-3.5" />
                    {t('chat.loadMoreRefs', {
                      count: Math.min(TOOL_REF_PAGE_SIZE, hiddenRefCount),
                      remaining: hiddenRefCount,
                    })}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </details>
  )
}

function ToolStatusIcon({
  isRunning,
  isError,
}: {
  isRunning: boolean
  isError?: boolean
}) {
  if (isRunning)
    return (
      <LoaderIcon className="size-3.5 animate-spin motion-reduce:animate-none" />
    )
  if (isError) return <CircleAlertIcon className="size-3.5" />
  return <CheckIcon className="size-3.5" />
}

function extractVibeUris(text: string | undefined): string[] {
  if (!text) return []
  const seen = new Set<string>()

  const parsed = parseJsonResult(text)
  if (parsed !== undefined) {
    collectStructuredUris(parsed, seen)
    return [...seen]
  }

  // Non-JSON tool results may contain XML/plain-text snippets with URI refs.
  if (text.includes('<memory')) {
    collectMemoryBlockUrisFromText(text, seen)
    if (seen.size > 0) return [...seen]
  }

  collectUrisFromText(text, seen)
  return [...seen]
}

function parseJsonResult(text: string): unknown {
  const trimmed = text.trim()
  if (!trimmed) return undefined

  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return undefined
  }
}

function collectStructuredUris(
  value: unknown,
  seen: Set<string>,
  path: string[] = [],
): void {
  if (typeof value === 'string') {
    collectUrisFromText(value, seen)
    return
  }

  if (Array.isArray(value)) {
    const parentKey = path[path.length - 1]
    if (isUriArrayKey(parentKey)) {
      for (const item of value) {
        if (typeof item !== 'string') continue
        const uri = cleanVibeUri(item)
        if (uri) seen.add(uri)
      }
      return
    }

    for (const item of value) collectStructuredUris(item, seen, path)
    return
  }

  if (!value || typeof value !== 'object') return

  for (const [key, nested] of Object.entries(value)) {
    if (isUriScalarKey(key) && typeof nested === 'string') {
      const uri = cleanVibeUri(nested)
      if (uri) seen.add(uri)
      continue
    }

    if (Array.isArray(nested) || (nested && typeof nested === 'object')) {
      collectStructuredUris(nested, seen, [...path, key])
      continue
    }

    if (typeof nested === 'string') {
      collectUrisFromText(nested, seen)
    }
  }
}

function collectUrisFromText(text: string, seen: Set<string>): void {
  const matches = text.match(VIBE_URI_RE) ?? []
  for (const match of matches) {
    const uri = cleanVibeUri(match)
    if (uri) seen.add(uri)
  }
}

function collectMemoryBlockUrisFromText(text: string, seen: Set<string>): void {
  const memoryBlocks = text.match(/<memory\b[\s\S]*?<\/memory>/g) ?? []
  for (const block of memoryBlocks) {
    const uriMatch = block.match(/<uri>([\s\S]*?)<\/uri>/)
    if (!uriMatch) continue
    const uri = cleanVibeUri(uriMatch[1])
    if (uri) seen.add(uri)
  }
}

function isUriScalarKey(key: string): boolean {
  if (key === 'target_uri') return false
  return key === 'uri' || key.endsWith('_uri')
}

function isUriArrayKey(key: string | undefined): boolean {
  return Boolean(key && (key === 'uris' || key.endsWith('_uris')))
}
