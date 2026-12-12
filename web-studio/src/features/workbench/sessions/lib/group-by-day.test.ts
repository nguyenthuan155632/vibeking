import { expect, it } from 'vitest'

import { groupByDay } from '#/features/workbench/sessions/lib/group-by-day'

it('groups by local calendar day and leaves out empty groups', () => {
  const now = new Date(2026, 11, 13, 7, 0)
  const at = (day: number, hour: number) =>
    new Date(2026, 11, day, hour).toISOString()
  const times = [at(13, 0), at(12, 23), at(11, 12), '']

  expect(groupByDay(times, (time) => time, now)).toEqual([
    { group: 'today', items: [times[0]] },
    { group: 'yesterday', items: [times[1]] },
    { group: 'earlier', items: [times[2], ''] },
  ])
  expect(groupByDay([], (time: string) => time, now)).toEqual([])
})
