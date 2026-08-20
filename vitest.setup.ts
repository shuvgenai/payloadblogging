// Any setup scripts you might need go here

// Load .env files. This project only ships `.env.local` (Next.js convention),
// not a plain `.env`, so `dotenv/config`'s default path finds nothing.
import { config as loadEnv } from 'dotenv'

loadEnv({ path: '.env.local' })
