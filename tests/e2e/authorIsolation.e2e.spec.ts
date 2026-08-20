import { test, expect, Page } from '@playwright/test'
import { getPayload, Payload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'

const AUTHOR_A_EMAIL = 'e2e-isolation-author-a@orbitumai.com'
const AUTHOR_B_EMAIL = 'e2e-isolation-author-b@orbitumai.com'
const PASSWORD = 'test-pass'
const POST_SLUG = 'e2e-isolation-author-a-post'
const POST_TITLE = 'E2E Isolation Author A Post'

let payload: Payload
let authorAPostId: number

async function seed() {
  payload = await getPayload({ config })

  await payload.delete({ collection: 'posts', where: { slug: { equals: POST_SLUG } } })
  await payload.delete({
    collection: 'users',
    where: { email: { in: [AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
  })

  const authorA = await payload.create({
    collection: 'users',
    data: { name: 'E2E Author A', email: AUTHOR_A_EMAIL, password: PASSWORD, role: 'author' },
  })
  await payload.create({
    collection: 'users',
    data: { name: 'E2E Author B', email: AUTHOR_B_EMAIL, password: PASSWORD, role: 'author' },
  })

  const post = await payload.create({
    collection: 'posts',
    data: {
      title: POST_TITLE,
      slug: POST_SLUG,
      _status: 'draft',
      authors: [authorA.id],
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
  authorAPostId = post.id
}

async function cleanup() {
  await payload.delete({ collection: 'posts', where: { slug: { equals: POST_SLUG } } })
  await payload.delete({
    collection: 'users',
    where: { email: { in: [AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
  })
}

test.describe('Admin UI — author isolation', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    await seed()

    const context = await browser.newContext()
    page = await context.newPage()

    await login({ page, user: { email: AUTHOR_B_EMAIL, password: PASSWORD } })
  })

  test.afterAll(async () => {
    await cleanup()
  })

  test("author B's posts list does not show author A's draft post", async () => {
    await page.goto('http://localhost:3000/blog/admin/collections/posts')
    await expect(page.locator('h1', { hasText: 'Posts' }).first()).toBeVisible()
    await expect(page.getByText(POST_TITLE)).toHaveCount(0)
  })

  test("author B cannot open author A's draft post directly by id", async () => {
    await page.goto(`http://localhost:3000/blog/admin/collections/posts/${authorAPostId}`)
    await expect(page.getByText(POST_TITLE)).toHaveCount(0)
  })
})
