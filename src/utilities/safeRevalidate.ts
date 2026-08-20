import type { Payload } from 'payload'

// revalidatePath/revalidateTag require an active Next.js request's static generation
// store. Local API writes made outside an HTTP request (tests, seed scripts, background
// jobs) have no such store and would otherwise throw and abort the write.
export const safeRevalidate = (payload: Payload, fn: () => void) => {
  try {
    fn()
  } catch (err) {
    payload.logger.debug(`Skipping revalidation outside a Next.js request context: ${err}`)
  }
}
