export const CHART_WIDTH = 1000
export const CHART_HEIGHT = 280

const STEPS = [1, 2, 2.5, 3, 4, 5, 6, 8, 10]

/** Top of the axis: three equal, round steps that hold the largest value. */
export function axisMax(largest: number): number {
  if (largest <= 0) return 3
  const step = largest / 3
  const magnitude = Math.pow(10, Math.floor(Math.log10(step)))
  const round = STEPS.find((candidate) => candidate * magnitude >= step) ?? 10
  return Math.max(1, round * magnitude) * 3
}

export function pointX(index: number, count: number): number {
  return ((index + 0.5) / count) * CHART_WIDTH
}

export function pointY(value: number, max: number): number {
  return CHART_HEIGHT - (value / max) * CHART_HEIGHT
}

/** Smooth line through the values that never overshoots them (Fritsch-Carlson). */
export function smoothPath(
  values: number[],
  max: number,
): { area: string; line: string } {
  const count = values.length
  if (count === 0) return { area: '', line: '' }
  const xs = values.map((_, index) => pointX(index, count))
  const ys = values.map((value) => pointY(value, max))
  const slopes = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
  const tangents = xs.map((_, i) => {
    if (slopes.length === 0) return 0
    if (i === 0) return slopes[0]
    if (i === count - 1) return slopes[count - 2]
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2
  })
  slopes.forEach((slope, i) => {
    if (slope === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      return
    }
    const a = tangents[i] / slope
    const b = tangents[i + 1] / slope
    const sum = a * a + b * b
    if (sum > 9) {
      const scale = 3 / Math.sqrt(sum)
      tangents[i] = scale * a * slope
      tangents[i + 1] = scale * b * slope
    }
  })
  const at = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`
  let line = `M${at(xs[0], ys[0])}`
  for (let i = 0; i < count - 1; i += 1) {
    const third = (xs[i + 1] - xs[i]) / 3
    line += ` C${at(xs[i] + third, ys[i] + tangents[i] * third)}`
    line += ` ${at(xs[i + 1] - third, ys[i + 1] - tangents[i + 1] * third)}`
    line += ` ${at(xs[i + 1], ys[i + 1])}`
  }
  const base = CHART_HEIGHT
  return {
    area: `${line} L${at(xs[count - 1], base)} L${at(xs[0], base)} Z`,
    line,
  }
}
