import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, Payload } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { Post } from '../../../payload-types'

// revalidatePath/revalidateTag require an active Next.js request's static generation
// store. Local API writes made outside an HTTP request (tests, seed scripts, background
// jobs) have no such store and would otherwise throw and abort the write.
const safeRevalidate = (payload: Payload, fn: () => void) => {
  try {
    fn()
  } catch (err) {
    payload.logger.debug(`Skipping revalidation outside a Next.js request context: ${err}`)
  }
}

export const revalidatePost: CollectionAfterChangeHook<Post> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    if (doc._status === 'published') {
      const path = `/${doc.slug}`

      payload.logger.info(`Revalidating post at path: ${path}`)

      safeRevalidate(payload, () => {
        revalidatePath(path)
        revalidateTag('posts-sitemap', 'max')
      })
    }

    // If the post was previously published, we need to revalidate the old path
    if (previousDoc._status === 'published' && doc._status !== 'published') {
      const oldPath = `/${previousDoc.slug}`

      payload.logger.info(`Revalidating old post at path: ${oldPath}`)

      safeRevalidate(payload, () => {
        revalidatePath(oldPath)
        revalidateTag('posts-sitemap', 'max')
      })
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Post> = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) {
    const path = `/${doc?.slug}`

    safeRevalidate(payload, () => {
      revalidatePath(path)
      revalidateTag('posts-sitemap', 'max')
    })
  }

  return doc
}
