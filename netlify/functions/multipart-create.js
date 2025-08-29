const { S3Client, CreateMultipartUploadCommand } = require("@aws-sdk/client-s3")
const { Redis } = require("@upstash/redis")
const { customAlphabet } = require("nanoid")
const { wrap } = require("./_http.js")

const nanoid = customAlphabet("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", 21)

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

exports.handler = wrap(async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" }
  const body = JSON.parse(event.body || "{}")
  const { filename, size, contentType, expiresMinutes } = body

  if (!filename || !size || size > 2*1024*1024*1024) return { statusCode: 400, body: "Invalid size or filename" }
  if (![5,10,20].includes(Number(expiresMinutes))) return { statusCode: 400, body: "Invalid expiry" }

  const id = nanoid()
  const token = nanoid(32)
  const safe = String(filename).replace(/[^a-zA-Z0-9._-]/g, "_")
  const key = `uploads/${new Date().toISOString().slice(0,10)}/${id}/${safe}`
  const expiresAt = Math.floor(Date.now()/1000) + (Number(expiresMinutes) * 60)

  const cmd = new CreateMultipartUploadCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    ContentType: contentType || "application/octet-stream",
    ServerSideEncryption: "AES256",
    Metadata: { "air-id": id }
  })
  const resp = await s3.send(cmd)

  await redis.hset(`air:${id}`, { key, filename, size: String(size), token, expiresAt: String(expiresAt), uploadId: resp.UploadId })
  await redis.expireat(`air:${id}`, expiresAt)
  await redis.zadd("air:expiries", { score: expiresAt, member: id })

  return {
    statusCode: 200,
    body: JSON.stringify({ id, token, key, uploadId: resp.UploadId, expiresAt })
  }
})
