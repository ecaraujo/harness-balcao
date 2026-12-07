import type { TicketRepository } from '../repositories/ticket-repository'

export class StatsService {
  constructor(private tickets: Pick<TicketRepository, 'countBy'>) {}

  async getStats() {
    const [statusRows, categoryRows, priorityRows] = await Promise.all([
      this.tickets.countBy('status'),
      this.tickets.countBy('category'),
      this.tickets.countBy('priority'),
    ])
    const byStatus: Record<string, number> = { open: 0, in_progress: 0, resolved: 0 }
    statusRows.forEach(({ key, count }) => { if (key) byStatus[key] = count })
    const byCategory: Record<string, number> = { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 }
    categoryRows.forEach(({ key, count }) => { byCategory[key || 'untriaged'] = count })
    const byPriority: Record<string, number> = { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 }
    priorityRows.forEach(({ key, count }) => { byPriority[key || 'untriaged'] = count })
    return { byStatus, byCategory, byPriority }
  }
}
