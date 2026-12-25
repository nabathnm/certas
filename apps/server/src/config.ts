import path from 'node:path'

const serverRoot = path.resolve(import.meta.dirname, '..')
const repoRoot = path.resolve(serverRoot, '../..')

function choice<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const value = process.env[name]?.trim()
  if (!value) return fallback
  if ((allowed as readonly string[]).includes(value)) return value as T
  throw new Error(`${name}="${value}" tidak dikenal. Pilihan: ${allowed.join(', ')}`)
}

function integer(name: string, fallback: number, min: number): number {
  const value = process.env[name]?.trim()
  if (!value) return fallback
  const n = Number(value)
  if (!Number.isInteger(n) || n < min) throw new Error(`${name}="${value}" harus bilangan bulat minimal ${min}`)
  return n
}

export function loadConfig(argv = process.argv.slice(2)) {
  try {
    process.loadEnvFile(path.join(repoRoot, '.env'))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
  const sim = argv.includes('--simulator')
  const dataRoot = process.env.CERTAMEN_DATA_DIR ?? path.join(repoRoot, 'data')

  return {
    port: integer('PORT', 3001, 1),
    /** Data simulasi dipisah agar tidak bercampur dengan sesi pengunjung asli. */
    dataDir: sim ? path.join(dataRoot, 'simulasi') : dataRoot,
    assetsDir: path.join(serverRoot, 'assets'),
    kioskDist: path.join(repoRoot, 'apps/kiosk/dist'),
    addonPath: path.join(repoRoot, 'native/canon-addon/prebuilt/camera.node'),
    camera: sim
      ? choice('SIMULATOR_CAMERA', ['webcam', 'simulator'], 'webcam')
      : choice('CAMERA_DRIVER', ['canon', 'webcam', 'simulator'], 'canon'),
    printer: {
      driver: sim ? 'simulator' : choice('PRINTER_DRIVER', ['windows', 'simulator'], 'windows'),
      name: process.env.PRINTER_NAME?.trim() ?? '',
      copies: integer('PRINT_COPIES', 1, 1),
    },
    cloud: {
      driver: sim ? 'simulator' : choice('CLOUD_DRIVER', ['off', 'google-drive', 'simulator'], 'off'),
      poolSize: integer('CLOUD_FOLDER_POOL', 10, 0),
      clientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '',
      refreshToken: process.env.GOOGLE_REFRESH_TOKEN?.trim() ?? '',
      parentFolderId: process.env.GOOGLE_PARENT_FOLDER_ID?.trim() ?? '',
    },
  }
}

export type Config = ReturnType<typeof loadConfig>
