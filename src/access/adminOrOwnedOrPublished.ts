import type { Access, Where } from 'payload'

import type { User } from '@/payload-types'

export const adminOrOwnedOrPublished: Access<User> = ({ req: { user } }) => {
  if (user?.role === 'admin') return true

  if (user) {
    const ownedOrPublished: Where = {
      or: [{ _status: { equals: 'published' } }, { authors: { in: [user.id] } }],
    }

    return ownedOrPublished
  }

  const publishedOnly: Where = {
    _status: {
      equals: 'published',
    },
  }

  return publishedOnly
}
