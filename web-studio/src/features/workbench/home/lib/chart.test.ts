import { describe, expect, it } from 'vitest'

import { axisMax, pointY, smoothPath } from './chart'

describe('axisMax', () => {
  it.each([
    [0, 3],
    [1, 3],
    [21_445_905, 24_000_000],
    [300, 300],
  ])('rounds %d up to %d', (largest, expected) => {
    expect(axisMax(largest)).toBeCloseTo(expected)
  })
})

describe('smoothPath', () => {
  it('is empty without values', () => {
    expect(smoothPath([], 3)).toEqual({ area: '', line: '' })
  })

  it('stays between neighbouring values', () => {
    const { line } = smoothPath([0, 0, 90, 0, 0], 90)
    const ys = [...line.matchAll(/,(-?[\d.]+)/g)].map((match) => +match[1])
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(pointY(90, 90))
    expect(Math.max(...ys)).toBeLessThanOrEqual(pointY(0, 90))
  })
})
