'use client'

import React from 'react'

import type { Header as HeaderType } from '@/payload-types'

import { CMSLink } from '@/components/Link'

export const HeaderNav: React.FC<{ data: HeaderType }> = ({ data }) => {
  const navItems = data?.navItems || []

  return (
    <nav className="flex gap-8 items-center">
      {navItems.map(({ link }, i) => {
        return (
          <CMSLink
            key={i}
            {...link}
            appearance="link"
            className="text-[14px] font-normal text-[var(--ink)] opacity-80 hover:opacity-100 no-underline hover:no-underline"
          />
        )
      })}
      <a href="https://orbitumai.com/book" className="btn-primary !text-[13px] !py-[9px] !px-[18px]">
        Book a call
      </a>
    </nav>
  )
}
