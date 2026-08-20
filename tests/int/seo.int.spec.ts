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
