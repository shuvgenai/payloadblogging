import { config as loadEnv } from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
loadEnv({ path: path.resolve(__dirname, '../.env.local') })

async function main() {
  const { createLocalReq, getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config')
  const { seed } = await import('../src/endpoints/seed')

  const payload = await getPayload({ config })
  const req = await createLocalReq({}, payload)
  await seed({ payload, req })
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
