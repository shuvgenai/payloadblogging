import canUseDOM from './canUseDOM'

export const getServerSideURL = () => {
  return (
    process.env.NEXT_PUBLIC_SERVER_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
  )
}

/**
 * Bare origin (protocol + host, no /blog basePath). Payload's Local/REST API
 * already returns upload URLs (media.url, media.sizes.*.url) prefixed with
 * the app's basePath when read inside a request context, so absolute URLs
 * built from those values must only add the origin — adding getServerSideURL()
 * (which includes /blog) on top would double the prefix.
 */
export const getServerOrigin = () => {
  try {
    return new URL(getServerSideURL()).origin
  } catch {
    return getServerSideURL()
  }
}

export const getClientSideURL = () => {
  if (canUseDOM) {
    const protocol = window.location.protocol
    const domain = window.location.hostname
    const port = window.location.port

    return `${protocol}//${domain}${port ? `:${port}` : ''}`
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }

  return process.env.NEXT_PUBLIC_SERVER_URL || ''
}
