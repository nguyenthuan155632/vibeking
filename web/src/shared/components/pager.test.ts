import { describe, expect, it } from 'vitest'

import { pageWindow } from '#/shared/components/pager'

describe('pageWindow', () => {
  it('keeps the current page between its neighbours and adds the last page', () => {
    expect(pageWindow(1, 100)).toEqual([1, 2, 3, 100])
    expect(pageWindow(50, 100)).toEqual([49, 50, 51, 100])
  })

  it('lists each page once near the end and for short lists', () => {
    expect(pageWindow(100, 100)).toEqual([98, 99, 100])
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(2, 2)).toEqual([1, 2])
  })
})
