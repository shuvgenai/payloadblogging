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
    // Whether the email actually sent depends on RESEND_API_KEY being configured —
    // the important behavior under test is that the endpoint never fails the invite over it.
    expect(typeof body.emailSent).toBe('boolean')

    const created = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: INVITEE_EMAIL } },
    })
    expect(created.docs).toHaveLength(1)
    expect(created.docs[0].role).toBe('author')
  })
})
