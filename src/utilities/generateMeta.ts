import type { Metadata } from 'next'

import type { Media, Post, Config } from '../payload-types'

import { mergeOpenGraph } from './mergeOpenGraph'
import { getServerSideURL, getServerOrigin } from './getURL'

export const getImageURL = (image?: Media | Config['db']['defaultIDType'] | null) => {
  // Static fallback lives in /public — not basePath-prefixed by Payload, so we add it ourselves.
  let url = getServerSideURL() + '/blog-og-default.webp'

  if (image && typeof image === 'object' && 'url' in image) {
    const ogUrl = image.sizes?.og?.url

    // Payload already returns upload URLs basePath-prefixed in request context.
    url = getServerOrigin() + (ogUrl || image.url)
  }

  return url
}

export const generateMeta = async (args: {
  doc: Partial<Post> | null
}): Promise<Metadata> => {
  const { doc } = args

  const ogImage = getImageURL(doc?.meta?.image)

  const title = doc?.meta?.title
    ? doc?.meta?.title + ' | OrbitumAI Blog'
    : 'OrbitumAI Blog'

  return {
    alternates: {
      canonical: Array.isArray(doc?.slug) ? `/${doc.slug.join('/')}` : `/${doc?.slug || ''}`,
    },
    description: doc?.meta?.description,
    openGraph: mergeOpenGraph({
      description: doc?.meta?.description || '',
      images: ogImage
        ? [
            {
              url: ogImage,
            },
          ]
        : undefined,
      title,
      url: Array.isArray(doc?.slug) ? doc?.slug.join('/') : '/',
    }),
    title,
  }
}
