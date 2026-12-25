import fs from 'node:fs'
import path from 'node:path'
import express, { type ErrorRequestHandler, type Request, type RequestHandler } from 'express'
import type { ApiError, Session, SystemStatus } from '@certamen/shared'
import type { AdminAuth } from '../admin/admin-auth.ts'
import type { CameraService } from '../camera/camera-service.ts'
import type { WebcamCamera } from '../camera/webcam.ts'
import type { CloudService } from '../cloud/cloud-service.ts'
import type { FrameStore } from '../frames/frame-store.ts'
import { AppError, notFound } from '../lib/errors.ts'
import { imageType } from '../lib/image.ts'
import type { Printer } from '../printing/printer.ts'
import type { SessionService } from '../sessions/session-service.ts'
import type { SessionStore, StoredSession } from '../sessions/session-store.ts'

export interface Services {
  auth: AdminAuth
  camera: CameraService
  cloud: CloudService
  frames: FrameStore
  printer: Printer
  sessions: SessionService
  store: SessionStore
  /** Hanya ada bila semua perangkat memakai simulator. */
  simulate?: (input: Record<string, unknown>) => void
  /** Hanya ada bila kamera memakai webcam laptop. */
  webcam?: WebcamCamera
}

const FILE_NAME = /^[\w-]+\.(jpg|png)$/

export function createApp(s: Services, kioskDist?: string) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
  const image = express.raw({ type: ['image/jpeg', 'image/png'], limit: '40mb' })

  const isOperator = (req: Request) => s.auth.isValid(req.get('x-admin-token'))
  const operator: RequestHandler = (req, _res, next) => {
    if (!isOperator(req)) throw new AppError('PIN_REQUIRED', 'Masuk dengan PIN operator dulu', 401)
    next()
  }

  app.get('/api/status', (_req, res) => {
    const status: SystemStatus = {
      camera: { state: s.camera.state, simulated: s.camera.simulated, webcam: Boolean(s.webcam) },
      printer: { simulated: s.printer.simulated },
      cloud: { enabled: s.cloud.enabled, online: s.cloud.online, simulated: s.cloud.simulated },
      admin: { hasPin: s.auth.hasPin },
    }
    res.json(status)
  })

  // Kamera
  app.get('/api/camera/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
      'Cache-Control': 'no-store',
    })
    const stop = s.camera.watch((jpeg) => {
      // Lewati frame bila layar belum selesai menerima frame sebelumnya.
      if (res.writableNeedDrain) return
      res.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpeg.length}\r\n\r\n`)
      res.write(jpeg)
      res.write('\r\n')
    })
    req.on('close', stop)
  })
  app.post('/api/camera/reconnect', async (_req, res) => {
    res.json({ ready: await s.camera.connect() })
  })

  const { webcam } = s
  if (webcam) {
    app.post('/api/camera/webcam-frame', image, (req, res) => {
      const jpeg = body(req)
      if (imageType(jpeg) !== 'jpg') throw new AppError('INVALID', 'Frame webcam harus JPEG')
      webcam.push(jpeg)
      if (s.camera.state === 'disconnected') void s.camera.connect()
      res.status(204).end()
    })
  }

  // Frame
  app.get('/api/frames', (req, res) => {
    // Token yang habis ditolak, bukan diam-diam dianggap pengunjung.
    if (req.get('x-admin-token') && !isOperator(req)) throw new AppError('PIN_REQUIRED', 'Masuk dengan PIN operator dulu', 401)
    const frames = s.frames.list()
    res.json(isOperator(req) ? frames : frames.filter((f) => f.active))
  })
  app.get('/api/frames/:id/design', (req, res) => {
    const file = s.frames.designPath(s.frames.get(req.params.id))
    if (!file) throw notFound('Desain')
    res.sendFile(path.basename(file), { root: path.dirname(file) })
  })
  app.post('/api/frames', operator, (req, res) => {
    res.status(201).json(s.frames.create(req.body))
  })
  app.put('/api/frames/:id', operator, (req: Request<{ id: string }>, res) => {
    res.json(s.frames.update(req.params.id, req.body))
  })
  app.put('/api/frames/:id/design', operator, image, (req: Request<{ id: string }>, res) => {
    res.json(s.frames.setDesign(req.params.id, body(req), req.query.onTop === 'true'))
  })
  app.delete('/api/frames/:id', operator, (req: Request<{ id: string }>, res) => {
    s.frames.remove(req.params.id)
    res.status(204).end()
  })

  // Sesi pengunjung
  app.post('/api/sessions', (req, res) => {
    res.status(201).json(publicSession(s.sessions.start(String(req.body?.frameId))))
  })
  app.get('/api/sessions', operator, (_req, res) => {
    res.json(s.store.all().filter((x) => x.result).slice(0, 50).map(publicSession))
  })
  app.get('/api/sessions/:id', (req, res) => {
    res.json(publicSession(s.store.get(req.params.id)))
  })
  app.post('/api/sessions/:id/photos', async (req, res) => {
    res.status(201).json({ photo: await s.sessions.capture(req.params.id) })
  })
  app.put('/api/sessions/:id/photos', (req, res) => {
    res.json(publicSession(s.sessions.setPhotos(req.params.id, req.body?.photos)))
  })
  app.post('/api/sessions/:id/result', image, (req: Request<{ id: string }>, res) => {
    res.json(publicSession(s.sessions.finish(req.params.id, body(req), String(req.query.filter))))
  })
  app.post('/api/sessions/:id/print', async (req, res) => {
    res.json(publicSession(await s.sessions.print(req.params.id, isOperator(req))))
  })
  app.get('/api/sessions/:id/files/:name', (req, res) => {
    const { id, name } = req.params
    const dir = s.store.dir(s.store.get(id).id)
    if (!FILE_NAME.test(name) || !fs.existsSync(path.join(dir, name))) throw notFound('Berkas')
    res.sendFile(name, { root: dir })
  })

  // Operator
  app.post('/api/admin/setup', (req, res) => {
    res.json({ token: s.auth.setup(String(req.body?.pin)) })
  })
  app.post('/api/admin/login', (req, res) => {
    res.json({ token: s.auth.login(String(req.body?.pin)) })
  })

  const { simulate } = s
  if (simulate) {
    app.post('/api/dev/simulate', (req, res) => {
      simulate(req.body ?? {})
      res.status(204).end()
    })
  }

  app.use('/api', () => {
    throw notFound('Alamat API')
  })
  if (kioskDist && fs.existsSync(kioskDist)) app.use(express.static(kioskDist))

  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const http = err as { status?: number; message?: string }
    let payload: ApiError = { code: 'INTERNAL', message: 'Terjadi kesalahan pada aplikasi' }
    let status = 500
    if (err instanceof AppError) {
      payload = { code: err.code, message: err.message }
      status = err.status
    } else if (http.status && http.status < 500) {
      payload = { code: 'INVALID', message: http.message ?? 'Permintaan tidak valid' }
      status = http.status
    } else {
      console.error('[server]', err)
    }
    res.status(status).json(payload)
  }
  app.use(onError)
  return app
}

function body(req: Request): Buffer {
  if (!Buffer.isBuffer(req.body)) throw new AppError('INVALID', 'Kirim gambar JPG atau PNG')
  return req.body
}

function publicSession(session: StoredSession): Session {
  const { folderId, uploadedFiles, ...rest } = session
  return rest
}
