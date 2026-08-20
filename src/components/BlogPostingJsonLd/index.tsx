import React from 'react'

import type { Post } from '@/payload-types'

import { getImageURL } from '@/utilities/generateMeta'
import { getServerSideURL } from '@/utilities/getURL'

export const BlogPostingJsonLd: React.FC<{ post: Post }> = ({ post }) => {
  const url = `${getServerSideURL()}/${post.slug}`
  const image = getImageURL(post.meta?.image)

  const authorNames = (post.populatedAuthors || [])
    .map((author) => author?.name)
    .filter((name): name is string => Boolean(name))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.meta?.description || undefined,
    image,
    url,
    datePublished: post.publishedAt || post.createdAt,
    dateModified: post.updatedAt,
    author:
      authorNames.length > 0
        ? authorNames.map((name) => ({ '@type': 'Person', name }))
        : { '@type': 'Organization', name: 'OrbitumAI' },
    publisher: {
      '@type': 'Organization',
      name: 'OrbitumAI',
    },
  }

  // Escape characters that could prematurely close the <script> tag or be
  // interpreted as HTML (e.g. a post title containing "</script>"). These are
  // all legal JSON string escapes, so the result remains valid JSON.
  const safeJson = JSON.stringify(jsonLd)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')

  return (
    // eslint-disable-next-line react/no-danger
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson }} />
  )
}
