FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat

# Install all deps (incl. dev) for the build stage
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund --omit=optional

# Build the Next.js app
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production-only deps for the runtime image
FROM base AS prod-deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund --omit=optional --omit=dev

# Runtime image. Not using Next's `standalone` output: Payload's CLI (used
# here to run migrations before the server starts) needs the full `payload`
# package + source config at runtime, which standalone's trace-based pruning
# does not reliably include.
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/src ./src
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/next-sitemap.config.cjs ./next-sitemap.config.cjs
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/redirects.ts ./redirects.ts
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && chown -R nextjs:nodejs /app

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["npm", "start"]
