import { describe, expect, it } from 'vitest'

import { lastDayOfHours } from './normalize'

const hours = ['2026-12-12', '2026-12-13'].flatMap((date) =>
  Array.from({ length: 24 }, (_, hour) => ({
    date,
    embedding_input: 0,
    hour,
    total: 0,
    vlm_input: 0,
    vlm_output: 0,
  })),
)

describe('lastDayOfHours', () => {
  it('ends with the current hour and covers 24 hours', () => {
    const points = lastDayOfHours(hours, '2026-12-13', 7)
    expect(points).toHaveLength(24)
    expect(points[0]).toMatchObject({ date: '2026-12-12', hour: 8 })
    expect(points.at(-1)).toMatchObject({ date: '2026-12-13', hour: 7 })
  })

  it('falls back to the newest points when the current hour is missing', () => {
    expect(lastDayOfHours(hours, '2026-12-14', 7)).toEqual(hours.slice(-24))
  })
})
