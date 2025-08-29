const { S3Client, UploadPartCommand } = require("@aws-sdk/client-s3")
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner")
const { wrap } = require("./_http.js")

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
})

exports.handler = wrap(async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" }
  const { key, uploadId, partNumber } = JSON.parse(event.body || "{}")
  if (!key || !uploadId || !partNumber) return { statusCode: 400, body: "Missing params" }

  const cmd = new UploadPartCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    UploadId: uploadId,
    PartNumber: Number(partNumber)
  })
  const url = await getSignedUrl(s3, cmd, { expiresIn: 60 }) // 60s per part
  return { statusCode: 200, body: JSON.stringify({ url }) }
})
