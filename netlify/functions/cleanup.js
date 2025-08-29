const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3")
const { Redis } = require("@upstash/redis")

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN
})

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
})

exports.handler = async () => {
  const now = Math.floor(Date.now()/1000)
  // Fetch up to 1000 expired IDs at a time
  const ids = await redis.zrangebyscore("air:expiries", "-inf", now, { limit: { offset: 0, count: 1000 } })
  let deleted = 0
  for (const id of ids) {
    const meta = await redis.hgetall(`air:${id}`)
    if (meta && meta.key) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: meta.key }))
        deleted++
      } catch {}
    }
    await redis.zrem("air:expiries", id)
    await redis.del(`air:${id}`)
  }
  return { statusCode: 200, body: `Purged ${deleted} object(s)` }
}

// Run every minute
exports.config = { schedule: "*/1 * * * *" }
