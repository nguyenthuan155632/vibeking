import { ArrowRightIcon } from 'lucide-react'
import type { KeyboardEvent, RefObject } from 'react'

import { Button } from '#/shared/ui/button'

export function RetrievalSearchBar({
  inputRef,
  onChange,
  onSubmit,
  placeholder,
  query,
  submitLabel,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onSubmit: () => void
  placeholder: string
  query: string
  submitLabel: string
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      onSubmit()
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-card py-2.5 pr-2.5 pl-5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-base outline-none placeholder:text-faint"
      />
      <Button
        aria-label={submitLabel}
        size="icon"
        className="shrink-0"
        onClick={onSubmit}
        disabled={query.trim().length === 0}
      >
        <ArrowRightIcon className="size-4" />
      </Button>
    </div>
  )
}
