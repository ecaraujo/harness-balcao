import { config } from './config/env'
import { createAiClient } from './integrations/ai-client'
import { createApp } from './http/app'
import { healthRepository } from './repositories/health-repository'
import { attachmentRepository } from './repositories/attachment-repository'
import { replyRepository } from './repositories/reply-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { StatsService } from './services/stats-service'
import { SuggestionService } from './services/suggestion-service'
import { TicketService } from './services/ticket-service'
import { TokenService } from './services/token-service'

const tokens = new TokenService(config.JWT_SECRET)
const ai = createAiClient({ mode: config.AI_MODE, apiKey: config.OPENAI_API_KEY })
const tickets = new TicketService(ticketRepository, replyRepository)
const attachments = new AttachmentService(attachmentRepository, tickets, config.UPLOAD_DIR)
const app = createApp({
  corsOrigin: config.CORS_ORIGIN,
  auth: new AuthService(userRepository),
  tokens,
  tickets,
  attachments,
  suggestions: new SuggestionService(ticketRepository, userRepository, ai),
  stats: new StatsService(ticketRepository),
  health: healthRepository,
})

app.listen(config.PORT, () => {
  console.log(`API rodando na porta ${config.PORT}`)
})
