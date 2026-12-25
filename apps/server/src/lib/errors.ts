import type { ErrorCode } from '@certamen/shared'

export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number

  constructor(code: ErrorCode, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export const notFound = (what: string) => new AppError('NOT_FOUND', `${what} tidak ditemukan`, 404)
