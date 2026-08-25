// Deterministic grayscale diagonal-stripe pattern for posts with no hero image.
// Same seed (post slug) always produces the same pattern.

const GRAYSCALE_SHADES = [
  '#0a0a0a',
  '#1f1f1f',
  '#3d3d3d',
  '#5c5c5c',
  '#7a7a7a',
  '#9c9c9c',
  '#bfbfbf',
  '#dcdcdc',
  '#f0f0f0',
  '#f7f7f7',
]

const STRIPE_COUNT_MIN = 4
const STRIPE_COUNT_RANGE = 4 // stripe count is STRIPE_COUNT_MIN..STRIPE_COUNT_MIN+RANGE-1

export type PlaceholderPattern = {
  angle: number
  stripeWidth: number
  shades: string[]
}

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i)
    hash |= 0 // force 32-bit int
  }
  return Math.abs(hash)
}

export function getPlaceholderPattern(seed: string): PlaceholderPattern {
  const hash = hashString(seed || 'placeholder')

  const angle = hash % 360
  const stripeCount = STRIPE_COUNT_MIN + (hash % STRIPE_COUNT_RANGE)
  const stripeWidth = 100 / stripeCount

  const shades: string[] = []
  for (let i = 0; i < stripeCount; i++) {
    const index = hashString(`${seed}-${i}`) % GRAYSCALE_SHADES.length
    shades.push(GRAYSCALE_SHADES[index])
  }

  return { angle, stripeWidth, shades }
}
