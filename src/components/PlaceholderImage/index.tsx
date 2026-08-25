import React from 'react'

import { getPlaceholderPattern } from '@/utilities/placeholderPattern'

// Stripes are drawn across an oversized square, then rotated around its
// center — the overscan keeps corners covered at any rotation angle.
const VIEWBOX_SIZE = 100
const OVERSCAN = 100 // extends the drawn area by this much on every side
const DRAW_SIZE = VIEWBOX_SIZE + OVERSCAN * 2
const DRAW_START = -OVERSCAN
const CENTER = VIEWBOX_SIZE / 2

export const PlaceholderImage: React.FC<{
  seed: string
  className?: string
}> = ({ seed, className }) => {
  const { angle, shades } = getPlaceholderPattern(seed)
  const stripeWidth = DRAW_SIZE / shades.length

  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Placeholder image"
    >
      <g transform={`rotate(${angle} ${CENTER} ${CENTER})`}>
        {shades.map((shade, index) => (
          <rect
            key={index}
            x={DRAW_START + index * stripeWidth}
            y={DRAW_START}
            width={stripeWidth}
            height={DRAW_SIZE}
            fill={shade}
          />
        ))}
      </g>
    </svg>
  )
}
