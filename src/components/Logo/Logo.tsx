import clsx from 'clsx'
import React from 'react'

interface Props {
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

export const Logo = (props: Props) => {
  const { loading: loadingFromProps, priority: priorityFromProps, className } = props

  const loading = loadingFromProps || 'lazy'
  const priority = priorityFromProps || 'low'

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-2 font-display font-black text-[17px] tracking-[-0.01em]',
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt="OrbitumAI"
        width={24}
        height={24}
        loading={loading}
        fetchPriority={priority}
        decoding="async"
        className="rounded-[6px]"
        src="/blog/logo.png"
      />
      <span>
        Orbitum<span className="text-[var(--gray)]">Ai</span>
      </span>
    </span>
  )
}
