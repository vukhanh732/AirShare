# AirShare — Plan & System Design

## Vision
Ultra-light, anonymous file sharing: pick a file (≤2GB), upload directly to S3, get a short-lived link/QR, auto-delete on expiry.

## User Stories

- **Upload a file**: As a guest user, I can drag & drop a file and select 5/10/20 minutes so that the file is temporary.
- **Share link**: As a guest user, I see a copyable link and a QR code after upload so I can share easily.
- **See countdown**: As a guest user, I see when the link will expire so I know urgency.
- **Try to access after expiry**: As a visitor, if I open an expired link, I see a polite error that the file is gone.
- **Mobile ready**: As a phone user, I can upload/download with progress and scan QR codes.

## Non-Functional Requirements

- **Privacy & Security**: No accounts; files stored privately in S3; access via unguessable link + short-lived signed GET. No public ACL.
- **Performance**: Uploads go client→S3 via multipart (parallel parts). Functions are tiny (signing/metadata).
- **Availability**: Stateless functions + managed S3 + managed Redis.
- **Cost**: Serverless-friendly; only pay for usage.
- **DX**: Simple local dev with Vite and optional `netlify dev`.

## Architecture

```
[Browser]
  |  1) POST /api/multipart/create (Netlify Function)
  v
[Redis] <-- store {id, token, key, expiresAt}
  ^
  | 2) Uppy requests signed part URLs /api/multipart/sign
  | 3) Client uploads parts directly to [S3]
  | 4) POST /api/multipart/complete
  |
  | 5) Share link https://site/d/:id/:token
  v
[Download Function] --> 302 to S3 pre-signed GET (60s)
       |
       +--> If expired => 410 Gone

[Scheduled Function] every minute:
  - find expired ids (ZSET <= now)
  - delete S3 object
  - DEL metadata
```

## Data Model (Redis)

- Key: `air:{id}` (HASH) → `key, filename, size, token, expiresAt, uploadId?`
- ZSET: `air:expiries` → member=`{id}`, score=`expiresAt` (unix seconds)

## Expiry Logic

- **Access expiry**: `download` checks `now >= expiresAt` and returns **410 Gone**.
- **Storage cleanup**: cron every minute: `zrangebyscore air:expiries -inf now`, delete S3 object, `zrem`, `del air:{id}`.

## API Endpoints (via redirects in netlify.toml)

- `POST /api/multipart/create` → `{ id, token, key, uploadId, expiresAt }`
- `POST /api/multipart/sign` → `{ url }`
- `POST /api/multipart/complete` → `204 No Content`
- `GET /d/:id/:token` → `302 Location: <signed S3 GET>` or `410`

## Security Controls

- Private S3 bucket, server-side encryption (AES256), pre-signed URLs (≤60s).
- Unguessable `{id}` + separate `token` in link.
- CORS restricted by `SITE_URL` env (dev defaults allowed).
- Minimal logs; no PII; only file metadata stored.
- Optional: simple download rate limit (future).

## UI Sketch

- Single card with pastel gradient.
- Uppy Dashboard for drop zone + progress.
- Dropdown for 5/10/20 min.
- After upload → link field, copy button, QR, countdown.

## Risks & Mitigations

- **Large files on flaky networks**: Use multipart + retries + parallel parts.
- **Function limits**: Avoid streaming through functions; keep handlers small.
- **Zombie objects**: Scheduled cleanup + TTL on metadata.
- **Hot links**: Short-lived signed GET (60s) and quick expiry windows.

## Milestones

1. **Scaffold & Deploy** (this repo) ✅
2. **S3/Redis wiring** (env vars, smoke test)
3. **Upload UX polish** (retry, error messages)
4. **Download page styling** (empty states/expired)
5. **Optional: Password-protect links**
6. **Optional: One-time download**

## Acceptance Criteria (MVP)

- Upload ≤2GB file from desktop/mobile.
- Choose 5/10/20 min; show countdown.
- Share link opens and downloads file before expiry.
- After expiry, link returns 410 and file is removed from S3 within ~1 minute.
```
