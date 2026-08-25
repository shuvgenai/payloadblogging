import { describe, expect, it } from 'vitest'

import { getPlaceholderPattern } from '@/utilities/placeholderPattern'

describe('getPlaceholderPattern', () => {
  it('is deterministic for the same seed', () => {
    const a = getPlaceholderPattern('my-first-post')
    const b = getPlaceholderPattern('my-first-post')
    expect(a).toEqual(b)
  })

  it('produces different patterns for different seeds', () => {
    const a = getPlaceholderPattern('my-first-post')
    const b = getPlaceholderPattern('a-totally-different-post')
    expect(a).not.toEqual(b)
  })

  it('only uses grayscale shades (equal R, G, B channels)', () => {
    const { shades } = getPlaceholderPattern('grayscale-check')
    for (const shade of shades) {
      const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(shade)
      expect(match, `"${shade}" is not a #rrggbb hex color`).not.toBeNull()
      const [, r, g, b] = match!
      expect(r.toLowerCase()).toBe(g.toLowerCase())
      expect(g.toLowerCase()).toBe(b.toLowerCase())
    }
  })

  it('returns an angle between 0 and 359 degrees', () => {
    const { angle } = getPlaceholderPattern('angle-check')
    expect(angle).toBeGreaterThanOrEqual(0)
    expect(angle).toBeLessThan(360)
  })
})
