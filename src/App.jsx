import React, { useEffect, useMemo, useRef, useState } from "react"
import Uppy from "@uppy/core"
import { Dashboard } from "@uppy/react"
import AwsS3Multipart from "@uppy/aws-s3-multipart"
import 'react'
import '@uppy/core/dist/style.min.css'
import '@uppy/dashboard/dist/style.min.css'
import QRCode from "qrcode.react"
import { formatDistanceStrict } from "date-fns"

const MAX_BYTES = 2 * 1024 * 1024 * 1024 // 2GB

const Card = ({ children }) => (
  <div className="max-w-3xl mx-auto mt-10 p-6 rounded-2xl shadow-xl bg-white/80 backdrop-blur border border-white/60">
    {children}
  </div>
)

function Countdown({ expiresAt }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!expiresAt) return null
  const remainingMs = Math.max(0, expiresAt - now)
  const done = remainingMs <= 0
  return (
    <div className={"text-center font-medium " + (done ? "text-red-600" : "text-grape")}>
      {done ? "This link has expired." : `Expires in ${formatDistanceStrict(now, expiresAt)}`}
    </div>
  )
}

export default function App() {
  const [expiry, setExpiry] = useState(10) // minutes
  const [share, setShare] = useState(null) // { id, token, expiresAt }
  const [error, setError] = useState(null)

  const uppy = useMemo(() => new Uppy({
    restrictions: {
      maxNumberOfFiles: 1,
      maxFileSize: MAX_BYTES
    },
    autoProceed: false
  }), [])

  const siteUrl = import.meta.env.VITE_SITE_URL || window.location.origin

  useEffect(() => {
    setError(null)
    uppy.use(AwsS3Multipart, {
      limit: 4,
      // Hook into multipart lifecycle with custom endpoints:
      createMultipartUpload: async (file) => {
        const res = await fetch('/api/multipart/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            size: file.size,
            contentType: file.type || 'application/octet-stream',
            expiresMinutes: expiry
          })
        })
        if (!res.ok) {
          const text = await res.text()
          throw new Error(text || 'Failed to init upload')
        }
        const data = await res.json()
        // Persist share info for the UI
        setShare({ id: data.id, token: data.token, expiresAt: data.expiresAt * 1000 })
        return { uploadId: data.uploadId, key: data.key }
      },
      signPart: async (file, { uploadId, key, partNumber }) => {
        const res = await fetch('/api/multipart/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadId, key, partNumber })
        })
        if (!res.ok) throw new Error('Failed to sign part')
        const { url } = await res.json()
        return url
      },
      completeMultipartUpload: async (file, { uploadId, key, parts }) => {
        const res = await fetch('/api/multipart/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadId, key, parts })
        })
        if (!res.ok) throw new Error('Failed to complete multipart upload')
        return { location: key }
      }
    })
    uppy.on('error', (e) => setError(e?.message || 'Upload error'))
    return () => uppy.close()
  }, [uppy, expiry])

  const shareUrl = share ? `${siteUrl}/d/${share.id}/${share.token}` : ''

  return (
    <div className="min-h-screen p-4">
      <header className="max-w-3xl mx-auto mt-6 text-center">
        <h1 className="text-4xl font-extrabold text-grape">AirShare</h1>
        <p className="text-gray-600 mt-2">Share any file up to 2GB anonymously. Link and QR expire automatically.</p>
      </header>

      <Card>
        <div className="flex items-center justify-between mb-4 gap-3">
          <label htmlFor="expiry" className="text-sm font-medium text-gray-700">Auto-delete after</label>
          <select id="expiry" value={expiry} onChange={(e)=>setExpiry(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-grape">
            <option value={5}>5 minutes</option>
            <option value={10}>10 minutes</option>
            <option value={20}>20 minutes</option>
          </select>
        </div>

        <Dashboard
          uppy={uppy}
          proudlyDisplayPoweredByUppy={false}
          height={320}
          hideUploadButton={false}
          note="Max 2GB. One file only."
          theme="light"
        />

        {error && <div role="alert" className="mt-4 text-sm text-red-700">{error}</div>}
      </Card>

      {share && (
        <Card>
          <div className="flex flex-col items-center gap-4">
            <Countdown expiresAt={share.expiresAt} />
            <input className="w-full px-3 py-2 rounded-xl border bg-white" readOnly value={shareUrl} />
            <div className="flex gap-2">
              <button
                className="px-4 py-2 rounded-xl bg-grape text-white shadow hover:opacity-90"
                onClick={() => navigator.clipboard.writeText(shareUrl)}>
                Copy Link
              </button>
              <a className="px-4 py-2 rounded-xl bg-gray-100 border hover:bg-gray-200"
                 href={shareUrl} target="_blank" rel="noreferrer">Open</a>
            </div>
            <div className="p-3 bg-white rounded-2xl shadow inline-block">
              <QRCode value={shareUrl} size={180} includeMargin />
            </div>
          </div>
        </Card>
      )}

      <footer className="text-center text-xs text-gray-500 my-10">
        Built with ❤️ for fast, private sharing.
      </footer>
    </div>
  )
}
