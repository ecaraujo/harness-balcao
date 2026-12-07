import type { TicketRepository } from '../repositories/ticket-repository'
import type { AiClient } from '../integrations/ai-client'

export class TriageService {
  constructor(private tickets: Pick<TicketRepository, 'findPendingTriage' | 'update'>, private ai: AiClient) {}

  async runOnce() {
    const tickets = await this.tickets.findPendingTriage(10)
    for (const ticket of tickets) {
      try {
        const result = await this.ai.classifyTicket(ticket)
        await this.tickets.update(ticket.id, { ...result, triageStatus: 'done' })
        console.log(`chamado ${ticket.id} triado: ${result.category}/${result.priority}`)
      } catch (err) {
        console.log(`falha na triagem do chamado ${ticket.id}: ${err instanceof Error ? err.message : String(err)}`)
        await this.tickets.update(ticket.id, { triageStatus: 'failed' })
      }
    }
  }
}
