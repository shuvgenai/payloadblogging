# Phase 3 — Roles, Invitations, Author Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an admin/author role system to the Users collection, an invitation-only account-creation flow (Resend email), author profile fields, public author pages, and required access-control tests proving authors cannot see each other's posts.

**Architecture:** Extend the existing `Users` collection with `role`/`slug`/`title`/`bio`/`linkedin`/`avatar` fields. Add two new access-control helpers (`isAdmin`, `isAdminOrSelf`) reused across `Users` and a new `isAdminOrAuthor` helper for `Posts`. Ownership of a post is enforced server-side in a `beforeChange` hook (non-admin authors can never set `authors` to anyone but themselves), not just in the UI. Admin-panel-only scoping (authors see only their own posts in the CMS list view, while the public site still shows everyone's published posts) uses Payload's `admin.baseFilter`, which is separate from `access.read` — this is the one non-obvious wrinkle, see Task 3. Invitations skip Payload's normal admin-create-with-password form entirely: a custom REST endpoint (`POST /api/users/invite`) creates the user server-side with a random password the admin never sees, then calls Payload's built-in `forgotPassword` local operation to email a real, expiring set-password link through Resend. A minimal custom admin view at `/admin/invite` is the UI for that endpoint.

**Tech Stack:** Payload 3.88.0, Next.js 16.3.0, `@payloadcms/db-postgres`, `@payloadcms/email-resend` (new), Vitest (`tests/int`), Playwright (`tests/e2e`).

**Spec:** Phase 3 section of the user's original blog-migration request (invitation-only roles, author-scoped access, author profile pages, required access-control tests). No separate spec file exists — this plan's Global Constraints section below captures every requirement verbatim.

## Global Constraints

- No public self-registration — `Users.access.create` must require an authenticated admin. There is no public `/admin/create-account` route in this template already, so this is enforced purely through collection access control.
- Two roles only: `admin` (full access — manage users, all posts, settings) and `author` (own posts only; cannot read/list/edit/delete other authors' posts or drafts; cannot see the Users collection at all except their own record).
- Invite flow: admin supplies name/email/role → user is created server-side with a password they never see → Payload's `forgotPassword` operation emails a secure, expiring set-password link via Resend → user sets password and logs in at `/blog/admin`.
- Resend "from" address: `noreply@orbitumai.com` (`RESEND_API_KEY` env var, already documented as a Phase 6 env var).
- User profile fields: `name` (existing), `slug`, `title`, `bio`, `linkedin`, `avatar`.
- Author pages live at `/author/[slug]` (Next.js `basePath: '/blog'` auto-prepends `/blog`, so `next/link` hrefs must NOT include the `/blog` prefix themselves — confirmed by existing code, e.g. `src/app/(frontend)/page.tsx` uses `url: '/'` not `url: '/blog'`).
- REQUIRED: automated tests proving an author cannot read, list, edit, or delete another author's posts/drafts via both the admin UI and the REST/GraphQL API, with passing output shown before this phase is considered done.
- Match existing code conventions exactly: access files return `boolean | Where` in the same shape as `src/access/authenticatedOrPublished.ts`; frontend archive pages follow the exact `PageRange` + `CollectionArchive` + `Pagination` pattern already used in `src/app/(frontend)/page.tsx`.

---

## Pre-flight: verified APIs (do not re-derive these — they were confirmed against the installed `node_modules/payload@3.88.0` and `node_modules/@payloadcms/email-resend@3.88.0` type declarations)

- `resendAdapter({ apiKey, defaultFromAddress, defaultFromName, overrideRecipientAddress? })` from `@payloadcms/email-resend`, passed to `buildConfig({ email: ... })`.
- `payload.forgotPassword({ collection, data: { email }, req, disableEmail? })` — Local API, triggers the collection's configured (or default) forgot-password email through whatever `email` adapter is configured. Default expiration is 1 hour (`auth.forgotPassword.expiration`, ms).
- `CollectionConfig.endpoints: Omit<Endpoint, 'root'>[]`, where `Endpoint = { path, method, handler }` and `handler: (req: PayloadRequest) => Promise<Response> | Response` (Web standard `Request`/`Response`; the endpoint is mounted at `/api/<collection-slug><path>`).
- `CollectionConfig.admin.baseFilter?: (args: { req, limit, page, sort, locale }) => Where | null` — filters the admin **List View** (and Lexical internal-link relationship pickers) only; it does NOT affect `access.read`, REST, GraphQL, or Local API results. This is the currently-recommended, non-deprecated option (`baseListFilter` is its deprecated predecessor).
- `slugField(args?: { useAsSlug?: string /* default 'title' */, name?: string /* default 'slug' */, required?: boolean })` from `payload` — already used in `Posts` as `slugField()`; `Users` needs `slugField({ useAsSlug: 'name' })` since `Users` has no `title` field.
- `FieldAccess<TData> = (args: { req, id?, data?, siblingData? }) => boolean` — same shape as collection `Access` but for a single field's `create`/`read`/`update`.

---

### Task 1: Fix stale e2e tests (prerequisite — they currently reference removed collections and the pre-basePath admin URL)

**Files:**
- Modify: `tests/helpers/login.ts`
- Modify: `tests/e2e/admin.e2e.spec.ts`
- Modify: `tests/e2e/frontend.e2e.spec.ts`

**Interfaces:**
- Produces: `login({ page, user, serverURL? })` now defaults `serverURL` such that the login URL is `http://localhost:3000/blog/admin/login` — every later e2e task in this plan calls `login()` and relies on this default.

These three files still reference the pre-Phase-1 template: the admin panel at `/admin` (should be `/blog/admin` now that `basePath: '/blog'` is set), the removed `pages` collection, and the homepage's old "Payload Website Template" title. They were never updated when Phase 1/2 landed, so `pnpm test:e2e` is currently broken. Fix in place before adding new e2e tests in Task 9.

- [ ] **Step 1: Update the login helper's default `serverURL` to route through the basePath**

In `tests/helpers/login.ts`, change:

```ts
export async function login({
  page,
  serverURL = 'http://localhost:3000',
  user,
}: LoginOptions): Promise<void> {
  await page.goto(`${serverURL}/admin/login`)

  await page.fill('#field-email', user.email)
  await page.fill('#field-password', user.password)
  await page.click('button[type="submit"]')

  await page.waitForURL(`${serverURL}/admin`)

  const dashboardArtifact = page.locator('span[title="Dashboard"]')
  await expect(dashboardArtifact).toBeVisible()
}
```

to:

```ts
export async function login({
  page,
  serverURL = 'http://localhost:3000/blog',
  user,
}: LoginOptions): Promise<void> {
  await page.goto(`${serverURL}/admin/login`)

  await page.fill('#field-email', user.email)
  await page.fill('#field-password', user.password)
  await page.click('button[type="submit"]')

  await page.waitForURL(`${serverURL}/admin`)

  const dashboardArtifact = page.locator('span[title="Dashboard"]')
  await expect(dashboardArtifact).toBeVisible()
}
```

- [ ] **Step 2: Rewrite `admin.e2e.spec.ts` to use `/blog/admin` and the `posts` collection instead of the removed `pages` collection**

Replace the full file with:

```ts
import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'

test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    await seedTestUser()

    const context = await browser.newContext()
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('can navigate to dashboard', async () => {
    await page.goto('http://localhost:3000/blog/admin')
    await expect(page).toHaveURL('http://localhost:3000/blog/admin')
    const dashboardArtifact = page.locator('span[title="Dashboard"]').first()
    await expect(dashboardArtifact).toBeVisible()
  })

  test('can navigate to list view', async () => {
    await page.goto('http://localhost:3000/blog/admin/collections/users')
    await expect(page).toHaveURL('http://localhost:3000/blog/admin/collections/users')
    const listViewArtifact = page.locator('h1', { hasText: 'Users' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view', async () => {
    await page.goto('http://localhost:3000/blog/admin/collections/posts/create')
    await expect(page).toHaveURL(/\/blog\/admin\/collections\/posts\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="title"]')
    await expect(editViewArtifact).toBeVisible()
  })
})
```

- [ ] **Step 3: Rewrite `frontend.e2e.spec.ts` to match the current homepage (blog index, not the template placeholder)**

Replace the full file with:

```ts
import { test, expect, Page } from '@playwright/test'

test.describe('Frontend', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    const context = await browser.newContext()
    page = await context.newPage()
  })

  test('can load homepage', async ({ page }) => {
    await page.goto('http://localhost:3000/blog')
    await expect(page).toHaveTitle(/OrbitumAI Blog/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Notes on shipping AI systems')
  })
})
```

- [ ] **Step 4: Run the e2e suite to confirm it's green again**

Run: `pnpm test:e2e`
Expected: PASS (3 admin tests, 1 frontend test). Requires Postgres up (`docker compose up -d postgres`) and `.env.local` with `DATABASE_URL`/`PAYLOAD_SECRET` set — if the dev server isn't already running, Playwright's `webServer` config starts `pnpm dev` automatically.

- [ ] **Step 5: Commit**

```bash
git add tests/helpers/login.ts tests/e2e/admin.e2e.spec.ts tests/e2e/frontend.e2e.spec.ts
git commit -m "test(e2e): fix stale admin/frontend e2e tests for /blog basePath"
```

---

### Task 2: Add `role` and author-profile fields to `Users`, with field-level and collection-level access control

**Files:**
- Create: `src/access/isAdmin.ts`
- Create: `src/access/isAdminOrSelf.ts`
- Modify: `src/collections/Users/index.ts`

**Interfaces:**
- Produces: `isAdmin: Access<User>` and `isAdminFieldLevel: FieldAccess<User>` (both true only when `req.user.role === 'admin'`) — reused in Task 3 and Task 5.
- Produces: `isAdminOrSelf: Access<User>` — admin sees/edits everyone, anyone else only their own record (`{ id: { equals: user.id } }`).
- Produces: `Users` fields `role: 'admin' | 'author'`, `slug`, `title`, `bio`, `linkedin`, `avatar` — consumed by Task 5 (invite endpoint sets `role`), Task 7 (author pages read `slug`/`title`/`bio`/`linkedin`/`avatar`), Task 8/9 (tests seed `role: 'author'`).

- [ ] **Step 1: Create `src/access/isAdmin.ts`**

```ts
import type { Access, FieldAccess } from 'payload'

import type { User } from '@/payload-types'

export const isAdmin: Access<User> = ({ req: { user } }) => {
  return user?.role === 'admin'
}

export const isAdminFieldLevel: FieldAccess<User> = ({ req: { user } }) => {
  return user?.role === 'admin'
}
```

- [ ] **Step 2: Create `src/access/isAdminOrSelf.ts`**

```ts
import type { Access } from 'payload'

import type { User } from '@/payload-types'

export const isAdminOrSelf: Access<User> = ({ req: { user } }) => {
  if (!user) return false
  if (user.role === 'admin') return true

  return {
    id: {
      equals: user.id,
    },
  }
}
```

- [ ] **Step 3: Replace `src/collections/Users/index.ts` in full**

```ts
import type { CollectionConfig } from 'payload'

import { slugField } from 'payload'

import { authenticated } from '../../access/authenticated'
import { isAdmin, isAdminFieldLevel } from '../../access/isAdmin'
import { isAdminOrSelf } from '../../access/isAdminOrSelf'

export const Users: CollectionConfig = {
  slug: 'users',
  access: {
    admin: authenticated,
    create: isAdmin,
    delete: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
  },
  admin: {
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
  },
  auth: true,
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      access: {
        update: isAdminFieldLevel,
      },
      admin: {
        position: 'sidebar',
      },
      defaultValue: 'author',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Author', value: 'author' },
      ],
      required: true,
    },
    {
      name: 'title',
      type: 'text',
      admin: {
        description: 'e.g. "Founder, OrbitumAI" — shown on the author page.',
      },
    },
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'linkedin',
      type: 'text',
      admin: {
        description: 'Full LinkedIn profile URL.',
      },
      validate: (value: unknown) => {
        if (!value) return true
        if (typeof value === 'string' && /^https:\/\/(www\.)?linkedin\.com\/.+/.test(value)) {
          return true
        }
        return 'Must be a full https://linkedin.com/... URL'
      },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
    ...slugField({ useAsSlug: 'name' }),
  ],
  timestamps: true,
}
```

Note: `admin.admin` (who can access the `/admin` panel UI at all — distinct from collection CRUD access) stays "any authenticated user" so authors can log in; per-collection `access.read`/`update`/etc. is what actually restricts what they see once inside.

- [ ] **Step 4: Regenerate Payload types (the `User` type gains `role`/`slug`/`title`/`bio`/`linkedin`/`avatar`)**

Run: `pnpm generate:types`
Expected: `src/payload-types.ts` regenerates with no errors; `User` interface now includes the new fields.

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/access/isAdmin.ts src/access/isAdminOrSelf.ts src/collections/Users/index.ts src/payload-types.ts
git commit -m "feat(users): add role, profile fields, and admin/self access control"
```

---

### Task 3: Scope `Posts` access and ownership by role/author

**Files:**
- Create: `src/access/isAdminOrAuthor.ts`
- Create: `src/access/adminOrOwnedOrPublished.ts`
- Modify: `src/collections/Posts/index.ts`

**Interfaces:**
- Consumes: `User['role']`, `User['id']` from Task 2.
- Produces: `Posts.access` scoped so non-admins can only update/delete their own posts, and only ever see other authors' posts when published. Produces a `beforeChange` hook forcing `authors: [req.user.id]` for any non-admin create/update, so ownership can never be spoofed through the API. Produces `admin.baseFilter` so the CMS list view shows authors ONLY their own posts (spec: "cannot see other users' posts/drafts" in the dashboard), even though the public site (via `access.read`) still shows everyone's published posts.

- [ ] **Step 1: Create `src/access/isAdminOrAuthor.ts` (governs update/delete)**

```ts
import type { Access } from 'payload'

import type { User } from '@/payload-types'

export const isAdminOrAuthor: Access<User> = ({ req: { user } }) => {
  if (!user) return false
  if (user.role === 'admin') return true

  return {
    authors: {
      in: [user.id],
    },
  }
}
```

- [ ] **Step 2: Create `src/access/adminOrOwnedOrPublished.ts` (governs read — replaces `authenticatedOrPublished` on `Posts` only)**

```ts
import type { Access } from 'payload'

import type { User } from '@/payload-types'

export const adminOrOwnedOrPublished: Access<User> = ({ req: { user } }) => {
  if (user?.role === 'admin') return true

  if (user) {
    return {
      or: [{ _status: { equals: 'published' } }, { authors: { in: [user.id] } }],
    }
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
```

This keeps the public/API read behavior intentionally broad (anyone — logged in or not — sees every published post, needed for the blog homepage/author pages/category pages to work), while Step 4 restricts the **admin dashboard's own list view** to just the current author's posts.

- [ ] **Step 3: Update `src/collections/Posts/index.ts` — swap access imports, add ownership hook and `baseFilter`**

Change the import block:

```ts
import { authenticated } from '../../access/authenticated'
import { authenticatedOrPublished } from '../../access/authenticatedOrPublished'
```

to:

```ts
import { authenticated } from '../../access/authenticated'
import { adminOrOwnedOrPublished } from '../../access/adminOrOwnedOrPublished'
import { isAdminOrAuthor } from '../../access/isAdminOrAuthor'
```

Change the `access` block:

```ts
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
```

to:

```ts
  access: {
    create: authenticated,
    delete: isAdminOrAuthor,
    read: adminOrOwnedOrPublished,
    update: isAdminOrAuthor,
  },
```

Add `baseFilter` to the existing `admin: { ... }` block (keep `defaultColumns`/`livePreview`/`preview`/`useAsTitle` as-is, just add this key):

```ts
  admin: {
    baseFilter: ({ req: { user } }) => {
      if (user?.role === 'admin') return null
      if (user) {
        return {
          authors: {
            in: [user.id],
          },
        }
      }
      return null
    },
    defaultColumns: ['title', 'slug', 'updatedAt'],
    // ...unchanged livePreview/preview/useAsTitle
  },
```

Add a `beforeChange` hook that forces ownership server-side. In the `hooks` block, change:

```ts
  hooks: {
    afterChange: [revalidatePost],
    afterRead: [populateAuthors],
    afterDelete: [revalidateDelete],
  },
```

to:

```ts
  hooks: {
    beforeChange: [enforceAuthorOwnership],
    afterChange: [revalidatePost],
    afterRead: [populateAuthors],
    afterDelete: [revalidateDelete],
  },
```

Add the hook function itself near the bottom of the file (above `export const Posts`, so it can be referenced, or below it as a separate exported const — add it as a new file for clarity):

- [ ] **Step 4: Create `src/collections/Posts/hooks/enforceAuthorOwnership.ts`**

```ts
import type { CollectionBeforeChangeHook } from 'payload'

export const enforceAuthorOwnership: CollectionBeforeChangeHook = ({ data, req }) => {
  const user = req.user

  if (!user || user.role === 'admin') {
    return data
  }

  return {
    ...data,
    authors: [user.id],
  }
}
```

Then import it in `src/collections/Posts/index.ts`:

```ts
import { enforceAuthorOwnership } from './hooks/enforceAuthorOwnership'
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/access/isAdminOrAuthor.ts src/access/adminOrOwnedOrPublished.ts src/collections/Posts/index.ts src/collections/Posts/hooks/enforceAuthorOwnership.ts
git commit -m "feat(posts): scope access/ownership by role, restrict admin list view to own posts"
```

---

### Task 4: Configure the Resend email adapter

**Files:**
- Modify: `package.json` (new dependency)
- Modify: `src/payload.config.ts`
- Modify: `.env.example`

**Interfaces:**
- Consumes: `resendAdapter` from `@payloadcms/email-resend` (verified signature in Pre-flight section).
- Produces: `buildConfig({ email: ... })` so Task 5's `payload.forgotPassword()` call actually sends mail instead of just logging a preview URL to the console.

- [ ] **Step 1: Add the dependency**

Run: `npm install @payloadcms/email-resend@3.88.0`
Expected: `package.json`/`package-lock.json` updated, version pinned to match the rest of the `@payloadcms/*` packages (3.88.0).

- [ ] **Step 2: Wire it into `src/payload.config.ts`**

Add the import:

```ts
import { resendAdapter } from '@payloadcms/email-resend'
```

Add `email` to the `buildConfig({...})` call, alongside the existing `db`:

```ts
  email: resendAdapter({
    apiKey: process.env.RESEND_API_KEY || '',
    defaultFromAddress: 'noreply@orbitumai.com',
    defaultFromName: 'OrbitumAI Blog',
  }),
```

- [ ] **Step 3: Document the new env var**

Add to `.env.example`, after `PAYLOAD_SECRET`:

```
# Resend API key — used to send account-invite / set-password emails
RESEND_API_KEY=YOUR_RESEND_API_KEY_HERE
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json src/payload.config.ts .env.example
git commit -m "feat(email): configure Resend adapter for account-invite emails"
```

---

### Task 5: Invite endpoint — admin creates a user, Resend emails a set-password link

**Files:**
- Create: `src/collections/Users/endpoints/invite.ts`
- Modify: `src/collections/Users/index.ts`

**Interfaces:**
- Consumes: `isAdmin` check inline (`req.user.role === 'admin'`), `payload.create`, `payload.forgotPassword` (verified signature in Pre-flight).
- Produces: `POST /api/users/invite` — body `{ name: string; email: string; role: 'admin' | 'author' }` — response `201 { id, email }` on success, `403` if caller isn't an admin, `400` on invalid body, `409` if the email already exists. Consumed by Task 6's admin UI view.

- [ ] **Step 1: Create `src/collections/Users/endpoints/invite.ts`**

```ts
import { randomBytes } from 'crypto'

import type { PayloadHandler } from 'payload'

type InviteBody = {
  email?: string
  name?: string
  role?: 'admin' | 'author'
}

export const inviteHandler: PayloadHandler = async (req) => {
  if (!req.user || req.user.role !== 'admin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = (await req.json?.()) as InviteBody | undefined
  const name = body?.name?.trim()
  const email = body?.email?.trim().toLowerCase()
  const role = body?.role

  if (!name || !email || (role !== 'admin' && role !== 'author')) {
    return Response.json(
      { error: 'name, email, and role ("admin" | "author") are required' },
      { status: 400 },
    )
  }

  const existing = await req.payload.find({
    collection: 'users',
    limit: 1,
    overrideAccess: true,
    where: { email: { equals: email } },
  })

  if (existing.totalDocs > 0) {
    return Response.json({ error: 'A user with that email already exists' }, { status: 409 })
  }

  const temporaryPassword = randomBytes(32).toString('hex')

  const user = await req.payload.create({
    collection: 'users',
    data: {
      name,
      email,
      password: temporaryPassword,
      role,
    },
    overrideAccess: true,
    req,
  })

  await req.payload.forgotPassword({
    collection: 'users',
    data: { email },
    req,
  })

  return Response.json({ id: user.id, email: user.email }, { status: 201 })
}
```

Note: `payload.forgotPassword` invalidates any password the user has and issues a fresh reset token/email regardless of what `temporaryPassword` was, so the random password is only ever a placeholder to satisfy the required-password DB constraint — it's never usable to log in (the reset flow always overwrites it before first login).

- [ ] **Step 2: Register the endpoint on `Users`**

In `src/collections/Users/index.ts`, add the import:

```ts
import { inviteHandler } from './endpoints/invite'
```

Add `endpoints` to the `Users` config (top level, alongside `access`):

```ts
  endpoints: [
    {
      handler: inviteHandler,
      method: 'post',
      path: '/invite',
    },
  ],
```

- [ ] **Step 3: Write the integration test for the endpoint**

Create `tests/int/invite.int.spec.ts`:

```ts
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

let payload: Payload

const ADMIN_EMAIL = 'invite-test-admin@orbitumai.com'
const AUTHOR_EMAIL = 'invite-test-author@orbitumai.com'
const INVITEE_EMAIL = 'invite-test-invitee@orbitumai.com'

describe('POST /api/users/invite', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    await payload.delete({
      collection: 'users',
      where: { email: { in: [ADMIN_EMAIL, AUTHOR_EMAIL, INVITEE_EMAIL] } },
    })

    await payload.create({
      collection: 'users',
      data: { name: 'Invite Test Admin', email: ADMIN_EMAIL, password: 'test-pass', role: 'admin' },
    })
    await payload.create({
      collection: 'users',
      data: { name: 'Invite Test Author', email: AUTHOR_EMAIL, password: 'test-pass', role: 'author' },
    })
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'users',
      where: { email: { in: [ADMIN_EMAIL, AUTHOR_EMAIL, INVITEE_EMAIL] } },
    })
  })

  it('rejects requests from a non-admin author', async () => {
    const loginResult = await payload.login({
      collection: 'users',
      data: { email: AUTHOR_EMAIL, password: 'test-pass' },
    })

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `JWT ${loginResult.token}`,
      },
      body: JSON.stringify({ name: 'Nope', email: INVITEE_EMAIL, role: 'author' }),
    })

    expect(res.status).toBe(403)
  })

  it('creates a user and sends a reset email when called by an admin', async () => {
    const loginResult = await payload.login({
      collection: 'users',
      data: { email: ADMIN_EMAIL, password: 'test-pass' },
    })

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `JWT ${loginResult.token}`,
      },
      body: JSON.stringify({ name: 'Invited Author', email: INVITEE_EMAIL, role: 'author' }),
    })

    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body.email).toBe(INVITEE_EMAIL)

    const created = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: INVITEE_EMAIL } },
    })
    expect(created.docs).toHaveLength(1)
    expect(created.docs[0].role).toBe('author')
  })
})
```

This test requires the dev server reachable at `NEXT_PUBLIC_SERVER_URL` (it hits the real REST endpoint, not the Local API, specifically to exercise the `req.user` role check as an HTTP caller would) — start it with `pnpm dev` in another terminal before running.

- [ ] **Step 4: Run it**

Run: `pnpm test:int`
Expected: PASS — both `invite.int.spec.ts` tests green, plus the pre-existing `api.int.spec.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/collections/Users/endpoints/invite.ts src/collections/Users/index.ts tests/int/invite.int.spec.ts
git commit -m "feat(users): admin-only invite endpoint sends Resend set-password email"
```

---

### Task 6: Minimal "Invite User" admin view

**Files:**
- Create: `src/components/InviteUserView/index.tsx`
- Create: `src/components/UsersListInviteLink/index.tsx`
- Modify: `src/payload.config.ts`
- Modify: `src/collections/Users/index.ts`

**Interfaces:**
- Consumes: `POST /api/users/invite` from Task 5.
- Produces: `/admin/invite` page (registered via `admin.components.views.invite`), reachable from a link injected above the `Users` list view.

- [ ] **Step 1: Create the invite form view — `src/components/InviteUserView/index.tsx`**

```tsx
'use client'

import React, { useState } from 'react'

const InviteUserView: React.FC = () => {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'author'>('author')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error' | 'success'>('idle')
  const [error, setError] = useState('')

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('submitting')
    setError('')

    const res = await fetch('/api/users/invite', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, role }),
    })

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `Request failed with status ${res.status}`)
      setStatus('error')
      return
    }

    setStatus('success')
    setName('')
    setEmail('')
    setRole('author')
  }

  return (
    <div style={{ maxWidth: 480, padding: '3rem 2rem' }}>
      <a href="../collections/users">&larr; Back to Users</a>
      <h1>Invite a user</h1>
      <p>They&apos;ll receive an email with a link to set their own password.</p>

      <form onSubmit={onSubmit}>
        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="invite-name">Name</label>
          <input
            id="invite-name"
            onChange={(e) => setName(e.target.value)}
            required
            type="text"
            value={name}
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="invite-email">Email</label>
          <input
            id="invite-email"
            onChange={(e) => setEmail(e.target.value)}
            required
            type="email"
            value={email}
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="invite-role">Role</label>
          <select
            id="invite-role"
            onChange={(e) => setRole(e.target.value as 'admin' | 'author')}
            value={role}
          >
            <option value="author">Author</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <button disabled={status === 'submitting'} type="submit">
          {status === 'submitting' ? 'Sending invite…' : 'Send invite'}
        </button>

        {status === 'error' && <p role="alert">{error}</p>}
        {status === 'success' && <p role="status">Invite sent.</p>}
      </form>
    </div>
  )
}

export default InviteUserView
```

- [ ] **Step 2: Create the list-view link — `src/components/UsersListInviteLink/index.tsx`**

```tsx
import React from 'react'

const UsersListInviteLink: React.FC = () => {
  return (
    <div style={{ padding: '1rem 0' }}>
      <a href="./invite">+ Invite user</a>
    </div>
  )
}

export default UsersListInviteLink
```

- [ ] **Step 3: Register the view in `src/payload.config.ts`**

In the `admin.components` block, alongside the existing `beforeLogin`/`beforeDashboard`, add:

```ts
    views: {
      invite: {
        Component: '@/components/InviteUserView',
        path: '/invite',
      },
    },
```

(The full `admin.components` block now has `beforeLogin`, `beforeDashboard`, and `views`.)

- [ ] **Step 4: Add the list-view link to `Users`**

In `src/collections/Users/index.ts`, add to `admin`:

```ts
  admin: {
    components: {
      beforeList: ['@/components/UsersListInviteLink'],
    },
    defaultColumns: ['name', 'email', 'role'],
    useAsTitle: 'name',
  },
```

- [ ] **Step 5: Regenerate the import map (Payload's admin panel needs to know about the new client components)**

Run: `pnpm generate:importmap`
Expected: completes with no errors; `src/app/(payload)/admin/importMap.js` (or equivalent generated file) is updated to include `InviteUserView` and `UsersListInviteLink`.

- [ ] **Step 6: Manual verification**

Run: `pnpm dev`, log in as the seeded admin at `http://localhost:3000/blog/admin`, open Users list, click "+ Invite user", submit the form with a throwaway email, confirm a `201`/"Invite sent." response (check `RESEND_API_KEY` is set in `.env.local`, or check the terminal for Payload's email-adapter log if you leave it unset — an unset key will cause Resend's API to reject the send, which is expected without a real key in local dev).

- [ ] **Step 7: Commit**

```bash
git add src/components/InviteUserView src/components/UsersListInviteLink src/payload.config.ts src/collections/Users/index.ts
git commit -m "feat(admin): add minimal Invite User view and Users-list entry point"
```

---

### Task 7: Author pages at `/author/[slug]`

**Files:**
- Create: `src/app/(frontend)/author/[slug]/page.tsx`
- Modify: `src/heros/PostHero/index.tsx`
- Delete: `src/utilities/formatAuthors.ts` (no longer used once author names render as links)

**Interfaces:**
- Consumes: `User.slug/title/bio/linkedin/avatar` from Task 2, `CollectionArchive`/`PageRange`/`Pagination` components (existing, same pattern as `src/app/(frontend)/page.tsx`).
- Produces: public author profile + post grid at `/author/[slug]` (rendered under `/blog/author/[slug]` via basePath).

- [ ] **Step 1: Create `src/app/(frontend)/author/[slug]/page.tsx`**

```tsx
import type { Metadata } from 'next/types'

import { CollectionArchive } from '@/components/CollectionArchive'
import { Media } from '@/components/Media'
import { PageRange } from '@/components/PageRange'
import { Pagination } from '@/components/Pagination'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import React from 'react'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export const revalidate = 600

type Args = {
  params: Promise<{
    slug: string
  }>
}

const findAuthor = async (slug: string) => {
  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'users',
    depth: 1,
    limit: 1,
    overrideAccess: true,
    where: {
      slug: { equals: slug },
    },
  })

  return result.docs?.[0] || null
}

export default async function Page({ params: paramsPromise }: Args) {
  const { slug } = await paramsPromise
  const author = await findAuthor(slug)

  if (!author) notFound()

  const payload = await getPayload({ config: configPromise })

  const posts = await payload.find({
    collection: 'posts',
    depth: 1,
    limit: 12,
    overrideAccess: false,
    where: {
      authors: { in: [author.id] },
    },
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
      <div className="wrap mb-14">
        <p className="eyebrow mb-3">Author</p>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          {author.avatar && typeof author.avatar === 'object' && (
            <Media
              resource={author.avatar}
              imgClassName="rounded-full"
              className="w-20 h-20 shrink-0"
            />
          )}
          <div>
            <h1 className="text-[clamp(32px,4.4vw,52px)]">{author.name}</h1>
            {author.title && <p className="eyebrow mt-2">{author.title}</p>}
          </div>
        </div>
        {author.bio && <p className="mt-6 max-w-[60ch]">{author.bio}</p>}
        {author.linkedin && (
          <a className="eyebrow mt-3 inline-block" href={author.linkedin} target="_blank" rel="noreferrer">
            LinkedIn ↗
          </a>
        )}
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

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'users',
    limit: 1000,
    overrideAccess: true,
    pagination: false,
    select: {
      slug: true,
    },
  })

  return docs.filter((doc) => doc.slug).map((doc) => ({ slug: doc.slug as string }))
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug } = await paramsPromise
  const author = await findAuthor(slug)

  const title = author?.name ? `${author.name} — OrbitumAI Blog` : 'Author — OrbitumAI Blog'

  return {
    title,
    description: author?.bio || undefined,
    openGraph: mergeOpenGraph({
      title,
      url: `/author/${slug}`,
    }),
  }
}
```

`overrideAccess: true` is used only for `findAuthor`/`generateStaticParams`, both of which just look up a `name`/`slug`/`title`/`bio`/`linkedin`/`avatar` for a public profile page — this is intentionally public data, not the access-controlled `posts` list, so bypassing `isAdminOrSelf` here is correct (otherwise no logged-out visitor could ever load an author page).

- [ ] **Step 2: Point `PostHero` author names at `/author/[slug]` instead of the deleted `formatAuthors` string**

Replace `src/heros/PostHero/index.tsx` in full (this is the file's exact current content with only the authors block and imports changed — verified by reading the file, not reconstructed from memory):

```tsx
import { formatDateTime } from 'src/utilities/formatDateTime'
import Link from 'next/link'
import React from 'react'

import type { Post } from '@/payload-types'

import { Media } from '@/components/Media'

export const PostHero: React.FC<{
  post: Post
}> = ({ post }) => {
  const { categories, heroImage, populatedAuthors, publishedAt, title } = post

  const authors = (populatedAuthors || []).filter(
    (author): author is NonNullable<typeof author> => Boolean(author?.id && author?.name),
  )

  return (
    <div className="wrap">
      <div className="max-w-[48rem] mx-auto pb-10">
        {categories && categories.length > 0 && (
          <div className="eyebrow mb-5">
            {categories.map((category, index) => {
              if (typeof category !== 'object' || category === null) return null
              const isLast = index === categories.length - 1
              return (
                <React.Fragment key={index}>
                  {category.title || 'Untitled category'}
                  {!isLast && <>, </>}
                </React.Fragment>
              )
            })}
          </div>
        )}

        <h1 className="text-[clamp(30px,4.6vw,54px)] mb-8">{title}</h1>

        <div className="flex flex-wrap gap-x-8 gap-y-3 items-center">
          {authors.length > 0 && (
            <p className="eyebrow">
              {authors.map((author, index) => {
                const isLast = index === authors.length - 1
                const isSecondToLast = index === authors.length - 2
                return (
                  <React.Fragment key={author.id}>
                    {author.slug ? (
                      <Link href={`/author/${author.slug}`} className="hover:text-[var(--ink)]">
                        {author.name}
                      </Link>
                    ) : (
                      author.name
                    )}
                    {!isLast && (isSecondToLast ? (authors.length > 2 ? ', and ' : ' and ') : ', ')}
                  </React.Fragment>
                )
              })}
            </p>
          )}
          {publishedAt && (
            <time className="eyebrow" dateTime={publishedAt}>
              {formatDateTime(publishedAt)}
            </time>
          )}
        </div>
      </div>

      {heroImage && typeof heroImage !== 'string' && (
        <div className="max-w-[64rem] mx-auto">
          <Media
            priority
            resource={heroImage}
            imgClassName="w-full h-auto rounded-xl object-cover"
          />
        </div>
      )}
    </div>
  )
}
```

The only changes from the current file: the `formatAuthors` import is gone, a `next/link` import is added, `hasAuthors`/`formatAuthors(...)` is replaced by a filtered `authors` array, and each author name is a `Link` to `/author/[slug]` (falling back to plain text if a given author has no `slug` yet, e.g. legacy data). `authors` now needs each author's `slug` — which means `Posts.populatedAuthors` (the denormalized array populated by `populateAuthors`) must include `slug`, not just `id`/`name` — see Step 3.

- [ ] **Step 3: Add `slug` to the `populatedAuthors` field and its populate hook**

In `src/collections/Posts/index.ts`, the `populatedAuthors` field currently has only `id`/`name` sub-fields — add `slug`:

```ts
    {
      name: 'populatedAuthors',
      type: 'array',
      access: {
        update: () => false,
      },
      admin: {
        disabled: true,
        readOnly: true,
      },
      fields: [
        {
          name: 'id',
          type: 'text',
        },
        {
          name: 'name',
          type: 'text',
        },
        {
          name: 'slug',
          type: 'text',
        },
      ],
    },
```

Then in `src/collections/Posts/hooks/populateAuthors.ts`, change:

```ts
        if (authorDocs.length > 0) {
          doc.populatedAuthors = authorDocs.map((authorDoc) => ({
            id: authorDoc.id,
            name: authorDoc.name,
          }))
        }
```

to:

```ts
        if (authorDocs.length > 0) {
          doc.populatedAuthors = authorDocs.map((authorDoc) => ({
            id: authorDoc.id,
            name: authorDoc.name,
            slug: authorDoc.slug,
          }))
        }
```

(`payload.findByID` here is a Local API call with no `req` passed, so it already defaults to `overrideAccess: true` — Task 2's `Users.access.read` change does not affect this hook.)

- [ ] **Step 4: Delete the now-unused `formatAuthors` utility**

Run: `rm src/utilities/formatAuthors.ts` (or delete via editor) — confirm nothing else imports it: `grep -rn "formatAuthors" src` should return no results after this change.

- [ ] **Step 5: Regenerate types and typecheck**

Run: `pnpm generate:types && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Manual verification**

Run: `pnpm dev`, open a published post, confirm the author name is a link to `/blog/author/<slug>` and that page renders the author's name/title/bio/LinkedIn/post grid.

- [ ] **Step 7: Commit**

```bash
git add "src/app/(frontend)/author" src/heros/PostHero/index.tsx src/collections/Posts/index.ts src/collections/Posts/hooks/populateAuthors.ts
git rm src/utilities/formatAuthors.ts
git commit -m "feat(frontend): add public author pages, link author names to them"
```

---

### Task 8: Integration tests proving author isolation (REQUIRED)

**Files:**
- Create: `tests/helpers/seedAuthors.ts`
- Create: `tests/int/author-isolation.int.spec.ts`

**Interfaces:**
- Consumes: `Posts`/`Users` access control from Task 2/3.
- Produces: `seedTwoAuthorsWithPosts()` / `cleanupTwoAuthorsWithPosts()` — reused by Task 9's e2e test.

- [ ] **Step 1: Create `tests/helpers/seedAuthors.ts`**

```ts
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

export const authorA = { email: 'author-a@orbitumai.com', password: 'test-pass-a', name: 'Author A' }
export const authorB = { email: 'author-b@orbitumai.com', password: 'test-pass-b', name: 'Author B' }

export type SeededAuthors = {
  authorAId: string
  authorBId: string
  authorADraftPostId: string
  authorBDraftPostId: string
}

export async function seedTwoAuthorsWithPosts(): Promise<SeededAuthors> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'users',
    where: { email: { in: [authorA.email, authorB.email] } },
  })
  await payload.delete({
    collection: 'posts',
    where: { title: { in: ['Author A Draft Post', 'Author B Draft Post'] } },
  })

  const userA = await payload.create({
    collection: 'users',
    data: { name: authorA.name, email: authorA.email, password: authorA.password, role: 'author' },
  })
  const userB = await payload.create({
    collection: 'users',
    data: { name: authorB.name, email: authorB.email, password: authorB.password, role: 'author' },
  })

  const postA = await payload.create({
    collection: 'posts',
    data: {
      title: 'Author A Draft Post',
      content: {
        root: {
          type: 'root',
          children: [{ type: 'paragraph', children: [{ type: 'text', text: 'draft' }] }],
          direction: null,
          format: '',
          indent: 0,
          version: 1,
        },
      },
      authors: [userA.id],
      _status: 'draft',
    },
  })

  const postB = await payload.create({
    collection: 'posts',
    data: {
      title: 'Author B Draft Post',
      content: {
        root: {
          type: 'root',
          children: [{ type: 'paragraph', children: [{ type: 'text', text: 'draft' }] }],
          direction: null,
          format: '',
          indent: 0,
          version: 1,
        },
      },
      authors: [userB.id],
      _status: 'draft',
    },
  })

  return {
    authorAId: String(userA.id),
    authorBId: String(userB.id),
    authorADraftPostId: String(postA.id),
    authorBDraftPostId: String(postB.id),
  }
}

export async function cleanupTwoAuthorsWithPosts(): Promise<void> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'posts',
    where: { title: { in: ['Author A Draft Post', 'Author B Draft Post'] } },
  })
  await payload.delete({
    collection: 'users',
    where: { email: { in: [authorA.email, authorB.email] } },
  })
}
```

- [ ] **Step 2: Create `tests/int/author-isolation.int.spec.ts`**

```ts
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'
import {
  authorA,
  authorB,
  seedTwoAuthorsWithPosts,
  cleanupTwoAuthorsWithPosts,
  SeededAuthors,
} from '../helpers/seedAuthors'

let payload: Payload
let seeded: SeededAuthors

describe('Author isolation — REST API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    seeded = await seedTwoAuthorsWithPosts()
  })

  afterAll(async () => {
    await cleanupTwoAuthorsWithPosts()
  })

  const loginAs = async (user: { email: string; password: string }) => {
    const result = await payload.login({
      collection: 'users',
      data: { email: user.email, password: user.password },
    })
    return result.token as string
  }

  it("Author B cannot read Author A's draft post by ID via REST", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/api/posts/${seeded.authorADraftPostId}`,
      { headers: { Authorization: `JWT ${token}` } },
    )

    expect([403, 404]).toContain(res.status)
  })

  it("Author B's post list via REST excludes Author A's draft", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/posts?limit=100`, {
      headers: { Authorization: `JWT ${token}` },
    })
    const body = await res.json()
    const ids = body.docs.map((doc: { id: string | number }) => String(doc.id))

    expect(ids).not.toContain(seeded.authorADraftPostId)
    expect(ids).toContain(seeded.authorBDraftPostId)
  })

  it("Author B cannot update Author A's draft post via REST", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/api/posts/${seeded.authorADraftPostId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `JWT ${token}` },
        body: JSON.stringify({ title: 'Hijacked' }),
      },
    )

    expect([403, 404]).toContain(res.status)
  })

  it("Author B cannot delete Author A's draft post via REST", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/api/posts/${seeded.authorADraftPostId}`,
      { method: 'DELETE', headers: { Authorization: `JWT ${token}` } },
    )

    expect([403, 404]).toContain(res.status)
  })

  it("Author B cannot read Author A's draft post via GraphQL", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `JWT ${token}` },
      body: JSON.stringify({
        query: `query { Post(id: "${seeded.authorADraftPostId}") { id title } }`,
      }),
    })
    const body = await res.json()

    expect(body.data?.Post).toBeFalsy()
  })

  it("Author B cannot read Author A's user record via REST", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/${seeded.authorAId}`, {
      headers: { Authorization: `JWT ${token}` },
    })

    expect([403, 404]).toContain(res.status)
  })

  it("Author B's users list via REST excludes Author A", async () => {
    const token = await loginAs(authorB)

    const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users?limit=100`, {
      headers: { Authorization: `JWT ${token}` },
    })
    const body = await res.json()
    const ids = body.docs.map((doc: { id: string | number }) => String(doc.id))

    expect(ids).not.toContain(seeded.authorAId)
  })
})
```

- [ ] **Step 3: Run it**

Run: `pnpm test:int`
Expected: PASS — all 7 new assertions green, plus pre-existing `api.int.spec.ts` and `invite.int.spec.ts`. This requires `pnpm dev` running in another terminal (these tests hit real REST/GraphQL HTTP endpoints, not just the Local API, precisely because "via the REST/GraphQL API" is what the spec requires proving).

- [ ] **Step 4: Commit**

```bash
git add tests/helpers/seedAuthors.ts tests/int/author-isolation.int.spec.ts
git commit -m "test(access): prove author isolation via REST and GraphQL APIs"
```

---

### Task 9: E2E test proving author isolation via the admin UI (REQUIRED)

**Files:**
- Create: `tests/e2e/author-isolation.e2e.spec.ts`

**Interfaces:**
- Consumes: `login()` from Task 1, `seedTwoAuthorsWithPosts`/`cleanupTwoAuthorsWithPosts`/`authorA`/`authorB` from Task 8.

- [ ] **Step 1: Create `tests/e2e/author-isolation.e2e.spec.ts`**

```ts
import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import {
  authorB,
  seedTwoAuthorsWithPosts,
  cleanupTwoAuthorsWithPosts,
  SeededAuthors,
} from '../helpers/seedAuthors'

test.describe('Author isolation — Admin UI', () => {
  let page: Page
  let seeded: SeededAuthors

  test.beforeAll(async ({ browser }) => {
    seeded = await seedTwoAuthorsWithPosts()

    const context = await browser.newContext()
    page = await context.newPage()
    await login({ page, user: authorB })
  })

  test.afterAll(async () => {
    await cleanupTwoAuthorsWithPosts()
  })

  test("Author B's posts list does not show Author A's draft", async () => {
    await page.goto('http://localhost:3000/blog/admin/collections/posts')
    await expect(page.locator('body')).not.toContainText('Author A Draft Post')
  })

  test("Author B cannot open Author A's post edit URL directly", async () => {
    await page.goto(
      `http://localhost:3000/blog/admin/collections/posts/${seeded.authorADraftPostId}`,
    )
    const forbiddenOrNotFound = page.getByText(/not found|not allowed|forbidden/i)
    await expect(forbiddenOrNotFound.first()).toBeVisible()
  })

  test('Author B cannot see the Users list at all', async () => {
    await page.goto('http://localhost:3000/blog/admin/collections/users')
    await expect(page.locator('body')).not.toContainText('Author A')
  })
})
```

The exact wording of Payload's "not found"/"not allowed" screen for a denied document should be confirmed by running the test once and reading the actual DOM text if the regex doesn't match — adjust the `getByText` pattern to whatever string Payload 3.88 actually renders (this is the one step in this plan intentionally left to be confirmed empirically rather than guessed, since it depends on exact UI copy this plan's author cannot verify without running the app).

- [ ] **Step 2: Run it**

Run: `pnpm test:e2e`
Expected: PASS — all 3 new tests green, plus the Task 1 tests.

- [ ] **Step 3: Run the FULL test suite and capture output for the user**

Run: `pnpm test`
Expected: PASS — all int + e2e tests green. This is the "passing test output" the spec requires showing before Phase 3 is done — paste the full terminal output back to the user, don't just say "tests pass."

- [ ] **Step 4: Commit**

```bash
git add tests/e2e/author-isolation.e2e.spec.ts
git commit -m "test(access): prove author isolation via the admin UI"
```

---

### Task 10: Fix the Phase 1 seed script for the new required `role` field

**Files:**
- Modify: `src/endpoints/seed/index.ts`

**Interfaces:**
- Consumes: `Users.role` from Task 2 (now `required: true`, so the existing seed's `payload.create` call for the demo admin user will fail validation without it).

- [ ] **Step 1: Add `role: 'admin'` to the seeded admin user**

In `src/endpoints/seed/index.ts`, change:

```ts
  const adminUser = await payload.create({
    collection: 'users',
    data: {
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  })
```

to:

```ts
  const adminUser = await payload.create({
    collection: 'users',
    data: {
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: 'admin',
    },
  })
```

- [ ] **Step 2: Re-run the seed to confirm it still works end-to-end**

Run: `pnpm dev`, then trigger the seed (via the "Seed your database" button on the admin dashboard, or `POST /api/seed` if the template exposes it that way — check `src/endpoints/seed/` for how it's wired if unsure).
Expected: seed completes without validation errors; the seeded admin's `role` shows as "Admin" in the Users list.

- [ ] **Step 3: Commit**

```bash
git add src/endpoints/seed/index.ts
git commit -m "fix(seed): set role: admin on the seeded demo admin user"
```

---

## Phase 3 exit checklist

- [ ] `pnpm test` (full int + e2e suite) passes — paste the output to the user.
- [ ] Manually invite a real author account via `/blog/admin/invite`, confirm the email arrives (needs a real `RESEND_API_KEY` and a verified `orbitumai.com` sending domain in Resend — flag to the user if this isn't set up yet, it may need to wait for Phase 6's Coolify env-var pass).
- [ ] Manually confirm: logging in as that author, they see only their own posts in the CMS, cannot see the Users list, and their author page renders correctly on the public site.
