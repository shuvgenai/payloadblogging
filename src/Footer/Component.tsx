import { getCachedGlobal } from '@/utilities/getGlobals'
import Link from 'next/link'
import React from 'react'

import { CMSLink } from '@/components/Link'
import { Logo } from '@/components/Logo/Logo'

export async function Footer() {
  const footerData = await getCachedGlobal('footer', 1)()

  const navItems = footerData?.navItems || []

  return (
    <footer className="mt-auto bg-[var(--black)] text-[var(--muted-color)] py-10 pb-6">
      <div className="wrap flex justify-between items-start flex-wrap gap-6">
        <div>
          <Link href="/" className="text-white mb-2 inline-block">
            <Logo />
          </Link>
          <div className="text-xs">The OrbitumAI blog — AI systems, shipped.</div>
        </div>

        <nav className="flex flex-col md:flex-row gap-4 md:gap-6 text-xs">
          {navItems.map(({ link }, i) => (
            <CMSLink className="text-[var(--muted-color)] hover:text-white" key={i} {...link} />
          ))}
          <a href="https://orbitumai.com" className="text-[var(--muted-color)] hover:text-white">
            orbitumai.com
          </a>
        </nav>
      </div>
      <div className="wrap mt-5 pt-4 border-t border-[var(--border-dark,#3a3a3c)] text-[11px] flex justify-between flex-wrap gap-2.5">
        <span>&copy; {new Date().getFullYear()} OrbitumAI. All rights reserved.</span>
      </div>
    </footer>
  )
}
