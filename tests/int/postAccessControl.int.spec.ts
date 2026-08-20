import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

let payload: Payload

const ADMIN_EMAIL = 'pac-test-admin@orbitumai.com'
const AUTHOR_A_EMAIL = 'pac-test-author-a@orbitumai.com'
const AUTHOR_B_EMAIL = 'pac-test-author-b@orbitumai.com'
const DRAFT_SLUG = 'pac-test-author-a-draft-post'
const PUBLISHED_SLUG = 'pac-test-author-a-published-post'

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL

let authorAId: number
let authorBId: number
let draftPostId: number
let publishedPostId: number
let authorAToken: string
let authorBToken: string

const richTextBody = (text: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', text, version: 1 }],
        version: 1,
      },
    ],
    direction: null,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

const gql = async (token: string, query: string) => {
  const res = await fetch(`${serverURL}/api/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `JWT ${token}`,
    },
    body: JSON.stringify({ query }),
  })

  return { status: res.status, body: await res.json() }
}

describe('Posts access control — author isolation', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({
      collection: 'posts',
      where: { slug: { in: [DRAFT_SLUG, PUBLISHED_SLUG] } },
    })
    await payload.delete({
      collection: 'users',
      where: { email: { in: [ADMIN_EMAIL, AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
    })

    await payload.create({
      collection: 'users',
      data: { name: 'PAC Admin', email: ADMIN_EMAIL, password: 'test-pass', role: 'admin' },
    })
    const authorA = await payload.create({
      collection: 'users',
      data: { name: 'PAC Author A', email: AUTHOR_A_EMAIL, password: 'test-pass', role: 'author' },
    })
    const authorB = await payload.create({
      collection: 'users',
      data: { name: 'PAC Author B', email: AUTHOR_B_EMAIL, password: 'test-pass', role: 'author' },
    })
    authorAId = authorA.id
    authorBId = authorB.id

    const draftPost = await payload.create({
      collection: 'posts',
      data: {
        title: 'PAC Author A Draft',
        slug: DRAFT_SLUG,
        _status: 'draft',
        authors: [authorAId],
        content: richTextBody('draft body'),
      },
    })
    draftPostId = draftPost.id

    const publishedPost = await payload.create({
      collection: 'posts',
      data: {
        title: 'PAC Author A Published',
        slug: PUBLISHED_SLUG,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        authors: [authorAId],
        content: richTextBody('published body'),
      },
    })
    publishedPostId = publishedPost.id

    const authorALogin = await payload.login({
      collection: 'users',
      data: { email: AUTHOR_A_EMAIL, password: 'test-pass' },
    })
    authorAToken = authorALogin.token as string

    const authorBLogin = await payload.login({
      collection: 'users',
      data: { email: AUTHOR_B_EMAIL, password: 'test-pass' },
    })
    authorBToken = authorBLogin.token as string
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'posts',
      where: { slug: { in: [DRAFT_SLUG, PUBLISHED_SLUG] } },
    })
    await payload.delete({
      collection: 'users',
      where: { email: { in: [ADMIN_EMAIL, AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
    })
  })

  describe('REST API', () => {
    it("author B cannot fetch author A's draft post by id", async () => {
      const res = await fetch(`${serverURL}/api/posts/${draftPostId}`, {
        headers: { Authorization: `JWT ${authorBToken}` },
      })
      expect(res.status).toBe(404)
    })

    it("author B's post list excludes author A's draft post", async () => {
      const res = await fetch(
        `${serverURL}/api/posts?where[slug][equals]=${DRAFT_SLUG}`,
        { headers: { Authorization: `JWT ${authorBToken}` } },
      )
      const body = await res.json()
      expect(body.totalDocs).toBe(0)
    })

    it("author B can read author A's published post (public content)", async () => {
      const res = await fetch(`${serverURL}/api/posts/${publishedPostId}`, {
        headers: { Authorization: `JWT ${authorBToken}` },
      })
      expect(res.status).toBe(200)
    })

    it("author B cannot update author A's draft post", async () => {
      const res = await fetch(`${serverURL}/api/posts/${draftPostId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `JWT ${authorBToken}`,
        },
        body: JSON.stringify({ title: 'Hijacked by B' }),
      })
      expect(res.status).toBeGreaterThanOrEqual(400)

      const stillA = await payload.findByID({
        collection: 'posts',
        id: draftPostId,
        overrideAccess: true,
      })
      expect(stillA.title).toBe('PAC Author A Draft')
    })

    it("author B cannot update author A's published post", async () => {
      const res = await fetch(`${serverURL}/api/posts/${publishedPostId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `JWT ${authorBToken}`,
        },
        body: JSON.stringify({ title: 'Hijacked by B' }),
      })
      expect(res.status).toBeGreaterThanOrEqual(400)

      const stillA = await payload.findByID({
        collection: 'posts',
        id: publishedPostId,
        overrideAccess: true,
      })
      expect(stillA.title).toBe('PAC Author A Published')
    })

    it("author B cannot delete author A's draft post", async () => {
      const res = await fetch(`${serverURL}/api/posts/${draftPostId}`, {
        method: 'DELETE',
        headers: { Authorization: `JWT ${authorBToken}` },
      })
      expect(res.status).toBeGreaterThanOrEqual(400)

      const stillExists = await payload.findByID({
        collection: 'posts',
        id: draftPostId,
        overrideAccess: true,
      })
      expect(stillExists).toBeTruthy()
    })

    it("author A can read and update their own draft post", async () => {
      const readRes = await fetch(`${serverURL}/api/posts/${draftPostId}`, {
        headers: { Authorization: `JWT ${authorAToken}` },
      })
      expect(readRes.status).toBe(200)

      const updateRes = await fetch(`${serverURL}/api/posts/${draftPostId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `JWT ${authorAToken}`,
        },
        body: JSON.stringify({ title: 'PAC Author A Draft' }),
      })
      expect(updateRes.status).toBe(200)
    })
  })

  describe('GraphQL API', () => {
    it("author B cannot read author A's draft post", async () => {
      const { body } = await gql(
        authorBToken,
        `query { Post(id: ${draftPostId}) { id title } }`,
      )
      expect(body.data?.Post ?? null).toBeNull()
    })

    it("author B's Posts query excludes author A's draft post", async () => {
      const { body } = await gql(
        authorBToken,
        `query { Posts(where: { slug: { equals: "${DRAFT_SLUG}" } }) { totalDocs } }`,
      )
      expect(body.data.Posts.totalDocs).toBe(0)
    })

    it("author B cannot update author A's draft post", async () => {
      const { body } = await gql(
        authorBToken,
        `mutation { updatePost(id: ${draftPostId}, data: { title: "Hijacked by B via GQL" }) { id } }`,
      )
      expect(body.errors?.length ?? 0).toBeGreaterThan(0)

      const stillA = await payload.findByID({
        collection: 'posts',
        id: draftPostId,
        overrideAccess: true,
      })
      expect(stillA.title).toBe('PAC Author A Draft')
    })

    it("author B cannot delete author A's draft post", async () => {
      const { body } = await gql(
        authorBToken,
        `mutation { deletePost(id: ${draftPostId}) { id } }`,
      )
      expect(body.errors?.length ?? 0).toBeGreaterThan(0)

      const stillExists = await payload.findByID({
        collection: 'posts',
        id: draftPostId,
        overrideAccess: true,
      })
      expect(stillExists).toBeTruthy()
    })
  })
})
