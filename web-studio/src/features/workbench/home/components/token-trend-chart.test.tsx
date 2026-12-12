// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { TokenTrendChart } from '#/features/workbench/home/components/token-trend-chart'
import type { HomeT } from '#/features/workbench/home/types/dashboard'

afterEach(cleanup)

const t = ((key: string) => key) as HomeT
const items = [
  {
    date: '2026-08-17',
    embedding_input: 0,
    total: 10,
    vlm_input: 10,
    vlm_output: 0,
  },
  {
    date: '2026-08-18',
    embedding_input: 1_411_688,
    total: 26_946_050,
    vlm_input: 21_445_905,
    vlm_output: 4_088_457,
  },
]

describe('TokenTrendChart', () => {
  it('draws the axis in round steps above the largest series', () => {
    render(<TokenTrendChart items={items} t={t} />)
    for (const label of ['24M', '16M', '8M', '0'])
      expect(screen.getByText(label)).toBeTruthy()
    expect(
      screen.getByRole('img', { name: 'tokenTrend.chartLabel' }),
    ).toBeTruthy()
  })

  it('shows the figures of a day under the pointer', () => {
    const { container } = render(<TokenTrendChart items={items} t={t} />)
    expect(screen.getByText('tokenTrend.peak')).toBeTruthy()
    const days = container.querySelectorAll('.grid > div')
    expect(days).toHaveLength(2)
    fireEvent.mouseEnter(days[1])
    expect(screen.getByText('26,946,050')).toBeTruthy()
    expect(screen.getByText('21,445,905')).toBeTruthy()
    expect(screen.queryByText('tokenTrend.peak')).toBeNull()
  })
})
