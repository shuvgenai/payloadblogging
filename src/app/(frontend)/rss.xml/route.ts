import { getPayload } from 'payload'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'

import { getImageURL } from '@/utilities/generateMeta'

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const getFeedPosts = unstable_cache(
  async () => {
    const payload = await getPayload({ config })

    const results = await payload.find({
      collection: 'posts',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 20,
      sort: '-publishedAt',
      where: {
        _status: {
          equals: 'published',
        },
      },
      select: {
        title: true,
        slug: true,
        publishedAt: true,
        updatedAt: true,
        meta: true,
      },
    })

    return results.docs
  },
  ['rss-feed'],
  {
    tags: ['posts-sitemap'],
  },
)

export async function GET() {
  const SITE_URL =
    process.env.NEXT_PUBLIC_SERVER_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    'https://example.com'

  const posts = await getFeedPosts()

  const items = posts
    .map((post) => {
      const url = `${SITE_URL}/${post.slug}`
      const image = getImageURL(post.meta?.image)
      const pubDate = new Date(post.publishedAt || post.updatedAt).toUTCString()

      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid>${escapeXml(url)}</guid>
      <pubDate>${pubDate}</pubDate>
      ${post.meta?.description ? `<description>${escapeXml(post.meta.description)}</description>` : ''}
      ${image ? `<enclosure url="${escapeXml(image)}" type="image/webp" />` : ''}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>OrbitumAI Blog</title>
    <link>${SITE_URL}</link>
    <description>The OrbitumAI blog.</description>
    <language>en-us</language>
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  })
}
