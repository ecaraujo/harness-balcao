import { config } from './config/env'
import { requireCopyConfig } from './config/required'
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

const runtimeConfig = requireCopyConfig(config)
const tokens = new TokenService(runtimeConfig.JWT_SECRET)
const ai = createAiClient({ mode: runtimeConfig.AI_MODE, apiKey: runtimeConfig.OPENAI_API_KEY })
const tickets = new TicketService(ticketRepository, replyRepository)
const attachments = new AttachmentService(attachmentRepository, tickets, runtimeConfig.UPLOAD_DIR)
const app = createApp({
  corsOrigin: runtimeConfig.CORS_ORIGIN,
  auth: new AuthService(userRepository),
  tokens,
  tickets,
  attachments,
  suggestions: new SuggestionService(ticketRepository, userRepository, ai),
  stats: new StatsService(ticketRepository),
  health: healthRepository,
})

app.listen(runtimeConfig.PORT, () => {
  console.log(`API rodando na porta ${runtimeConfig.PORT}`)
})
