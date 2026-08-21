import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

let payload: Payload

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL

describe('Users afterChange/afterDelete revalidation', () => {
  const EMAIL = 'seo-test-author@orbitumai.com'

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({
      collection: 'users',
      where: { email: { equals: EMAIL } },
    })
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'users',
      where: { email: { equals: EMAIL } },
    })
  })

  it('does not throw when creating/updating/deleting a user outside a Next.js request', async () => {
    const user = await payload.create({
      collection: 'users',
      data: { name: 'SEO Test Author', email: EMAIL, password: 'test-pass', role: 'author' },
    })

    await payload.update({
      collection: 'users',
      id: user.id,
      data: { title: 'Updated Title' },
    })

    await payload.delete({
      collection: 'users',
      id: user.id,
    })

    // The assertion is simply that none of the three local-API calls above threw —
    // safeRevalidate must catch the missing-static-generation-store error the same
    // way it already does for Posts (see postAccessControl.int.spec.ts).
    expect(true).toBe(true)
  })
})

describe('Canonical URLs', () => {
  it('homepage has a canonical link tag pointing at the server URL', async () => {
    const res = await fetch(`${serverURL}/`)
    const html = await res.text()
    expect(html).toContain(`<link rel="canonical" href="${serverURL}/"`)
  })
})

describe('BlogPosting JSON-LD', () => {
  const SLUG = 'seo-test-jsonld-post'
  let postId: number

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({ collection: 'posts', where: { slug: { equals: SLUG } } })

    const post = await payload.create({
      collection: 'posts',
      data: {
        title: 'SEO Test JSON-LD Post',
        slug: SLUG,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        content: {
          root: {
            type: 'root',
            children: [
              { type: 'paragraph', children: [{ type: 'text', text: 'body', version: 1 }], version: 1 },
            ],
            direction: null,
            format: '' as const,
            indent: 0,
            version: 1,
          },
        },
      },
    })
    postId = post.id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', id: postId })
  })

  it('renders a valid BlogPosting JSON-LD script tag', async () => {
    const res = await fetch(`${serverURL}/${SLUG}`)
    const html = await res.text()

    const match = html.match(
      /<script type="application\/ld\+json">(.*?)<\/script>/s,
    )
    expect(match).not.toBeNull()

    const jsonLd = JSON.parse(match![1])
    expect(jsonLd['@type']).toBe('BlogPosting')
    expect(jsonLd.headline).toBe('SEO Test JSON-LD Post')
    expect(jsonLd.datePublished).toBeTruthy()
  })

  it('escapes </script> in post fields so the JSON-LD script tag cannot be broken out of', async () => {
    const XSS_SLUG = 'seo-test-jsonld-xss-post'
    const XSS_TITLE = 'Breakout Title </script><script>alert(1)</script>'

    await payload.delete({ collection: 'posts', where: { slug: { equals: XSS_SLUG } } })

    const xssPost = await payload.create({
      collection: 'posts',
      data: {
        title: XSS_TITLE,
        slug: XSS_SLUG,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        content: {
          root: {
            type: 'root',
            children: [
              { type: 'paragraph', children: [{ type: 'text', text: 'body', version: 1 }], version: 1 },
            ],
            direction: null,
            format: '' as const,
            indent: 0,
            version: 1,
          },
        },
      },
    })

    try {
      const res = await fetch(`${serverURL}/${XSS_SLUG}`)
      const html = await res.text()

      const openTags = html.match(/<script type="application\/ld\+json">/g)
      expect(openTags).not.toBeNull()
      expect(openTags!.length).toBe(1)

      const match = html.match(
        /<script type="application\/ld\+json">(.*?)<\/script>/s,
      )
      expect(match).not.toBeNull()

      const jsonLd = JSON.parse(match![1])
      expect(jsonLd.headline).toBe(XSS_TITLE)
    } finally {
      await payload.delete({ collection: 'posts', id: xssPost.id })
    }
  })
})

describe('authors-sitemap.xml', () => {
  const EMAIL = 'seo-test-sitemap-author@orbitumai.com'
  let authorId: number

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({ collection: 'users', where: { email: { equals: EMAIL } } })

    const author = await payload.create({
      collection: 'users',
      data: { name: 'SEO Sitemap Author', email: EMAIL, password: 'test-pass', role: 'author' },
    })
    authorId = author.id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'users', id: authorId })
  })

  it('includes the author page URL', async () => {
    const res = await fetch(`${serverURL}/authors-sitemap.xml`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('xml')

    const xml = await res.text()
    expect(xml).toContain(`${serverURL}/author/seo-sitemap-author`)
  })
})

describe('rss.xml', () => {
  const EMAIL = 'seo-test-rss-author@orbitumai.com'
  const SLUG = 'seo-test-rss-post'
  let authorId: number
  let postId: number

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({ collection: 'posts', where: { slug: { equals: SLUG } } })
    await payload.delete({ collection: 'users', where: { email: { equals: EMAIL } } })

    const author = await payload.create({
      collection: 'users',
      data: { name: 'SEO Test RSS Author', email: EMAIL, password: 'test-pass', role: 'author' },
    })
    authorId = author.id

    // Create the post via a real HTTP request against the running server (not the
    // Local API) so the revalidatePost afterChange hook runs inside an actual
    // Next.js request context — Local API writes made from this test process have
    // no static generation store, so revalidateTag('posts-sitemap') would be a
    // silent no-op (see safeRevalidate.ts) and the rss.xml route's unstable_cache
    // would never see the new post.
    const loginRes = await fetch(`${serverURL}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, password: 'test-pass' }),
    })
    const { token } = await loginRes.json()

    const createRes = await fetch(`${serverURL}/api/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `JWT ${token}`,
      },
      body: JSON.stringify({
        title: 'SEO Test RSS Post',
        slug: SLUG,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        content: {
          root: {
            type: 'root',
            children: [
              { type: 'paragraph', children: [{ type: 'text', text: 'body', version: 1 }], version: 1 },
            ],
            direction: null,
            format: '' as const,
            indent: 0,
            version: 1,
          },
        },
      }),
    })
    const created = await createRes.json()
    postId = created.doc.id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', id: postId })
    await payload.delete({ collection: 'users', id: authorId })
  })

  it('is well-formed RSS with a channel and at least one item', async () => {
    // The route's unstable_cache is tagged 'posts-sitemap' and invalidated by the
    // revalidatePost hook fired from the REST create above. In this dev-server
    // environment that invalidation is not always visible on the very next request
    // (the cache can serve one stale response before a background refresh catches
    // up), so poll briefly instead of asserting on a single fetch.
    let status = 0
    let contentType: string | null = null
    let xml = ''

    for (let attempt = 0; attempt < 10; attempt++) {
      const res = await fetch(`${serverURL}/rss.xml`)
      status = res.status
      contentType = res.headers.get('content-type')
      xml = await res.text()
      if (xml.includes('<item>')) break
      await new Promise((resolve) => setTimeout(resolve, 500))
    }

    expect(status).toBe(200)
    expect(contentType).toContain('xml')
    expect(xml).toContain('<rss')
    expect(xml).toContain('<channel>')
    expect(xml).toContain('<item>')
  })
})
