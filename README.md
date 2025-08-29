# AirShare

Upload files (up to **2GB**) anonymously from any device. Share via **link or QR code**. Files **auto-delete** after **5, 10, or 20 minutes**.

> Frontend: React + Vite + Tailwind • Uploads: Uppy (multipart direct-to-S3) • Backend: Netlify Functions + Upstash Redis + Amazon S3

## Quickstart (Local)

1. **Install**  
   ```bash
   npm i
   ```

2. **Create `.env`** (or use Netlify CLI env).  
   Copy `.env.example` and fill in values (see **Environment Variables** below).

3. **Run dev**  
   ```bash
   npm run dev
   ```
   Vite dev server at http://localhost:5173

> For local function testing with your env vars, we recommend installing Netlify CLI (`npm i -g netlify-cli`) and running `netlify dev`.

## Deploy (Netlify)

1. Push this repo to GitHub.
2. **Connect** the repo to Netlify.
3. Set **Environment variables** in Netlify UI (see below).
4. Netlify builds with `npm run build` and deploys `dist/`.
5. Scheduled **cleanup** function runs every minute to purge expired files.

## Environment Variables

```
AWS_REGION=ap-southeast-2
S3_BUCKET=your-private-bucket
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...

UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...

# Used for CORS allowlist and for constructing share links during dev.
SITE_URL=https://your-site.netlify.app
VITE_SITE_URL=http://localhost:5173
```

### AWS (S3) Setup

- Create a **private** S3 bucket in a region close to your users.
- Create an IAM user with access limited to this bucket/prefix:
  - `s3:PutObject`, `s3:AbortMultipartUpload`, `s3:ListMultipartUploadParts`, `s3:CompleteMultipartUpload`, `s3:GetObject`, `s3:DeleteObject`
- Save the keys to Netlify env vars.

### Redis (Upstash) Setup

- Create a new Upstash Redis database.
- Copy the REST URL and TOKEN to Netlify env vars.

## How it works

- **Client → S3 (direct):** Uppy uses our Netlify functions to create a multipart upload, sign each part, and complete it directly to S3 (no 2GB payload through functions).
- **Metadata:** On create, we store `{ id, token, key, expiresAt, filename, size }` in Redis and put the `id` in a ZSET sorted by `expiresAt`.
- **Share:** After upload, the UI shows `https://your-site/d/:id/:token` and renders a QR code.
- **Download:** The `/d/:id/:token` function validates expiry and issues a short-lived **pre-signed GET** to S3, returning an HTTP **302** redirect.
- **Expiry:** A Netlify **scheduled function** runs every minute to delete expired S3 objects and clean Redis.

## Scripts

- `npm run dev` – Vite dev server
- `npm run build` – Build static site to `dist/`

## Tech

- React 18, Vite, Tailwind CSS
- Uppy + `@uppy/aws-s3-multipart`
- Netlify Functions (+ Scheduled Function for cleanup)
- Amazon S3 (private bucket, pre-signed URLs)
- Upstash Redis (REST API) for metadata + expiry index

## License

MIT
