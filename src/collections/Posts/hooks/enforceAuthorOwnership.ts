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
