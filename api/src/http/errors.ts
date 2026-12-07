import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express'
import { AppError } from '../domain/errors'

type AsyncRoute = (req: Request, res: Response, next: NextFunction) => Promise<unknown>

export function asyncHandler(fn: AsyncRoute): RequestHandler {
  return (req, res, next) => { void fn(req, res, next).catch(next) }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

function hasName(value: unknown, name: string): value is Error {
  return value instanceof Error && value.name === name
}

function hasType(value: unknown, type: string): boolean {
  return typeof value === 'object' && value !== null && 'type' in value && value.type === type
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.code, message: err.message })
  if (hasName(err, 'MulterError')) return res.status(422).json({ error: 'validation_error', message: err.message })
  if (hasType(err, 'entity.parse.failed')) return res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
  console.log('erro inesperado', err)
  return res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
