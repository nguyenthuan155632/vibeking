type EmptyLogsStateProps = {
  description: string
  title: string
}

export function EmptyLogsState({ description, title }: EmptyLogsStateProps) {
  return (
    <div className="mt-4 flex min-h-64 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-dash px-6 text-center">
      <p className="pane-title">{title}</p>
      <p className="max-w-md text-[13px] leading-relaxed text-body">
        {description}
      </p>
    </div>
  )
}
