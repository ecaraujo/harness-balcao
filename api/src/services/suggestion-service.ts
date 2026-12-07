import { AppError } from '../domain/errors'
import type { CurrentUser } from '../domain/ticket'
import type { TicketRepository } from '../repositories/ticket-repository'
import type { UserRepository } from '../repositories/user-repository'
import type { AiClient } from '../integrations/ai-client'

export class SuggestionService {
  constructor(
    private tickets: Pick<TicketRepository, 'findById'>,
    private users: Pick<UserRepository, 'findById'>,
    private ai: Pick<AiClient, 'suggestReply'>,
  ) {}

  async suggest(user: CurrentUser, ticketId: string) {
    if (user.role === 'customer') throw new AppError(403, 'forbidden', 'Só atendentes e admins podem pedir sugestão')
    const ticket = await this.tickets.findById(ticketId)
    if (!ticket) throw new AppError(404, 'not_found', 'Chamado não encontrado')
    const customer = await this.users.findById(ticket.customerId)
    return this.ai.suggestReply({ customerName: customer?.name || 'cliente', title: ticket.title, description: ticket.description })
  }
}
