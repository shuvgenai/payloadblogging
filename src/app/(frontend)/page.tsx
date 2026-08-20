import type { Metadata } from 'next/types'

import { CollectionArchive } from '@/components/CollectionArchive'
import { PageRange } from '@/components/PageRange'
import { Pagination } from '@/components/Pagination'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'
import PageClient from './page.client'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export const dynamic = 'force-static'
export const revalidate = 600

export default async function Page() {
  const payload = await getPayload({ config: configPromise })

  const posts = await payload.find({
    collection: 'posts',
    depth: 1,
    limit: 12,
    overrideAccess: false,
    select: {
      title: true,
      slug: true,
      categories: true,
      meta: true,
      heroImage: true,
      publishedAt: true,
      populatedAuthors: true,
    },
  })

  return (
    <div className="pt-32 pb-24">
      <PageClient />
      <div className="wrap mb-14">
        <p className="eyebrow mb-3">OrbitumAI Blog</p>
        <h1 className="text-[clamp(32px,4.4vw,52px)]">Notes on shipping AI systems</h1>
      </div>

      <div className="wrap mb-8">
        <PageRange
          collection="posts"
          currentPage={posts.page}
          limit={12}
          totalDocs={posts.totalDocs}
        />
      </div>

      <CollectionArchive posts={posts.docs} />

      <div className="wrap">
        {posts.totalPages > 1 && posts.page && (
          <Pagination page={posts.page} totalPages={posts.totalPages} />
        )}
      </div>
    </div>
  )
}

export function generateMetadata(): Metadata {
  return {
    alternates: {
      canonical: '/',
    },
    title: 'OrbitumAI Blog',
    description: 'Notes on shipping AI systems — from the OrbitumAI team.',
    openGraph: mergeOpenGraph({
      title: 'OrbitumAI Blog',
      url: '/',
    }),
  }
}
