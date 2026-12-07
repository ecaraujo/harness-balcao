import { Router } from 'express'
import { AppError } from '../../domain/errors'
import type { AuthService } from '../../services/auth-service'
import { EmailTakenError, InvalidCredentialsError, loginSchema, registerSchema } from '../../services/auth-service'
import type { TokenService } from '../../services/token-service'
import { asyncHandler } from '../errors'
import { createAuth, currentUser } from '../middlewares/auth'

export function createAuthRoutes(deps: { auth: AuthService; tokens: TokenService }) {
  const router = Router()
  const middleware = createAuth(deps.tokens)
  router.post('/register', asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) throw new AppError(422, 'validation_error', parsed.error.issues[0].message)
    try {
      res.status(201).json(await deps.auth.register(parsed.data))
    } catch (err) {
      if (err instanceof EmailTakenError) throw new AppError(409, 'email_taken', err.message)
      throw err
    }
  }))
  router.post('/login', asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) throw new AppError(422, 'validation_error', parsed.error.issues[0].message)
    try {
      const user = await deps.auth.login(parsed.data)
      res.json({ token: deps.tokens.sign(user), user })
    } catch (err) {
      if (err instanceof InvalidCredentialsError) throw new AppError(401, 'invalid_credentials', err.message)
      throw err
    }
  }))
  router.get('/me', middleware.requireAuth, asyncHandler(async (_req, res) => {
    const user = await deps.auth.getMe(currentUser(res).id)
    if (!user) throw new AppError(401, 'unauthorized', 'Usuário não encontrado')
    res.json(user)
  }))
  return router
}
