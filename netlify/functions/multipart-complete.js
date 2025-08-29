const { S3Client, CompleteMultipartUploadCommand } = require("@aws-sdk/client-s3")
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
  const { key, uploadId, parts } = JSON.parse(event.body || "{}")
  if (!key || !uploadId || !Array.isArray(parts) || parts.length === 0) return { statusCode: 400, body: "Missing params" }

  await s3.send(new CompleteMultipartUploadCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    UploadId: uploadId,
    MultipartUpload: { Parts: parts.map(p => ({ ETag: p.ETag, PartNumber: Number(p.PartNumber) })) }
  }))

  return { statusCode: 204, body: "" }
})
