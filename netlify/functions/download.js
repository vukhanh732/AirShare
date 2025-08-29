const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3")
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner")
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

exports.handler = async (event) => {
  const parts = (event.path || "").split("/").filter(Boolean)
  // path: /.netlify/functions/download/d/:id/:token or via redirect /d/:id/:token
  const idx = parts.findIndex(p => p === "d")
  const id = parts[idx + 1]
  const token = parts[idx + 2]

  if (!id || !token) return { statusCode: 404, body: "Not found" }

  const meta = await redis.hgetall(`air:${id}`)
  if (!meta || !meta.token || meta.token !== token) return { statusCode: 404, body: "Not found" }

  const now = Math.floor(Date.now()/1000)
  if (now >= Number(meta.expiresAt)) return { statusCode: 410, body: "Gone" }

  const cmd = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: meta.key,
    ResponseContentDisposition: `attachment; filename="${meta.filename || 'file'}"`
  })
  const signed = await getSignedUrl(s3, cmd, { expiresIn: 60 }) // 60s
  return {
    statusCode: 302,
    headers: { Location: signed },
    body: ""
  }
}
