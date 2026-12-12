export type DayGroup = 'earlier' | 'today' | 'yesterday'

/** Split items, already newest first, into today, yesterday and before. */
export function groupByDay<T>(
  items: T[],
  getTime: (item: T) => string,
  now = new Date(),
): { group: DayGroup; items: T[] }[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const groups: Record<DayGroup, T[]> = {
    earlier: [],
    today: [],
    yesterday: [],
  }
  for (const item of items) {
    const time = new Date(getTime(item))
    if (time >= today) groups.today.push(item)
    else if (time >= yesterday) groups.yesterday.push(item)
    else groups.earlier.push(item)
  }
  return (['today', 'yesterday', 'earlier'] as const)
    .map((group) => ({ group, items: groups[group] }))
    .filter((entry) => entry.items.length > 0)
}
