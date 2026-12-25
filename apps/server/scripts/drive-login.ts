/** Mengambil refresh token Google Drive sekali saja: npm run drive:login */
import { randomBytes } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { loadConfig } from '../src/config.ts'

const { clientId, clientSecret } = loadConfig([]).cloud
if (!clientId || !clientSecret) {
  console.error('Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env dulu. Panduan: docs/GOOGLE-DRIVE.md')
  process.exit(1)
}

const state = randomBytes(16).toString('hex')
let redirectUri = ''

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', redirectUri)
  const code = url.searchParams.get('code')
  if (!code || url.searchParams.get('state') !== state) {
    res.writeHead(400).end('Permintaan tidak valid')
    return
  }
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  const data = (await response.json()) as { refresh_token?: string; error_description?: string }
  res.end('Selesai. Kembali ke terminal.')
  if (data.refresh_token) console.log(`\nSalin baris ini ke .env:\nGOOGLE_REFRESH_TOKEN=${data.refresh_token}`)
  else console.error('Gagal:', data.error_description ?? 'Google tidak memberi refresh token')
  server.close()
  process.exitCode = data.refresh_token ? 0 : 1
})

server.listen(0, '127.0.0.1', () => {
  redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.file',
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString()
  console.log('Buka alamat ini di browser lalu masuk dengan akun Drive operator:\n')
  console.log(url.toString())
})
