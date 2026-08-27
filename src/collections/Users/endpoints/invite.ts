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
    // The Users collection has no `versions.drafts` config, so `draft` has no runtime effect
    // here (Payload's create operation only saves a draft when the collection has drafts
    // enabled). This is required purely to satisfy TypeScript: Payload's generated `Options`
    // type is a union of `{ data: RequiredDataFromCollectionSlug; draft?: false }` (which
    // requires the auto-generated `slug` field to be present in `data`) and
    // `{ data: DraftDataFromCollectionSlug; draft: true }` (which makes `slug` optional). Since
    // `slug` is populated by a `beforeValidate` hook (see `slugField` in
    // `src/collections/Users/index.ts`), not passed by callers, only the second branch matches.
    draft: true,
    overrideAccess: true,
    req,
  })

  // The invite must succeed even if the email provider is down or misconfigured —
  // the admin can always trigger a password reset again from the login screen.
  let emailSent = true
  try {
    await req.payload.forgotPassword({
      collection: 'users',
      data: { email },
      req,
    })
  } catch (err) {
    emailSent = false
    req.payload.logger.error({ err, msg: `Failed to send invite email to ${email}` })
  }

  return Response.json({ id: user.id, email: user.email, emailSent }, { status: 201 })
}
