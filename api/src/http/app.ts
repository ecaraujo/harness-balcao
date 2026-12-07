import express, { type Express } from 'express'
import cors from 'cors'
import type { AuthService } from '../services/auth-service'
import type { TokenService } from '../services/token-service'
import type { TicketService } from '../services/ticket-service'
import type { AttachmentService } from '../services/attachment-service'
import type { SuggestionService } from '../services/suggestion-service'
import type { StatsService } from '../services/stats-service'
import { createAuthRoutes } from './routes/auth'
import { createAttachmentRoutes } from './routes/attachments'
import { createHealthRoutes } from './routes/health'
import { createStatsRoutes } from './routes/stats'
import { createTicketRoutes } from './routes/tickets'
import { createAuth } from './middlewares/auth'
import { errorHandler, notFoundHandler } from './errors'

export type AppDeps = {
  corsOrigin: string
  auth: AuthService
  tokens: TokenService
  tickets: TicketService
  attachments: AttachmentService
  suggestions: SuggestionService
  stats: StatsService
  health: { pingDatabase(): Promise<void> }
}

export function createApp(deps: AppDeps): Express {
  const app = express()
  const auth = createAuth(deps.tokens)
  app.use(cors({ origin: deps.corsOrigin }))
  app.use(express.json())
  app.use('/api/health', createHealthRoutes(deps.health))
  app.use('/api/auth', createAuthRoutes({ auth: deps.auth, tokens: deps.tokens }))
  app.use('/api/tickets', createTicketRoutes({ tickets: deps.tickets, attachments: deps.attachments, suggestions: deps.suggestions, auth }))
  app.use('/api/attachments', createAttachmentRoutes({ attachments: deps.attachments, auth }))
  app.use('/api/stats', createStatsRoutes({ stats: deps.stats, auth }))
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
