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
