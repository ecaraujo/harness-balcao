import type { NextFunction, Request, RequestHandler, Response } from 'express'
import type { CurrentUser, Role } from '../../domain/ticket'
import { AppError } from '../../domain/errors'
import type { TokenService } from '../../services/token-service'

declare module 'express-serve-static-core' {
  interface Locals {
    user?: CurrentUser
  }
}

export function currentUser(res: Response): CurrentUser {
  if (!res.locals.user) throw new AppError(401, 'unauthorized', 'Token inválido')
  return res.locals.user
}

export function createAuth(tokens: TokenService) {
  const requireAuth: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
    }
    try {
      res.locals.user = tokens.verify(header.slice(7))
      return next()
    } catch {
      return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
    }
  }

  const requireRole = (...roles: Role[]): RequestHandler => (_req, res, next) => {
    const user = res.locals.user
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    return next()
  }

  return { requireAuth, requireRole }
}

export type AuthMiddleware = ReturnType<typeof createAuth>
