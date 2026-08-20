import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { User } from '../../../payload-types'
import { safeRevalidate } from '@/utilities/safeRevalidate'

export const revalidateAuthor: CollectionAfterChangeHook<User> = ({
  doc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate && doc.slug) {
    const path = `/author/${doc.slug}`

    payload.logger.info(`Revalidating author page at path: ${path}`)

    safeRevalidate(payload, () => {
      revalidatePath(path)
      revalidateTag('authors-sitemap', 'max')
    })
  }
  return doc
}

export const revalidateAuthorDelete: CollectionAfterDeleteHook<User> = ({
  doc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate && doc?.slug) {
    const path = `/author/${doc.slug}`

    safeRevalidate(payload, () => {
      revalidatePath(path)
      revalidateTag('authors-sitemap', 'max')
    })
  }
  return doc
}
