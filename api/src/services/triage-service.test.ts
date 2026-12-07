import { describe, expect, it } from 'vitest'
import type { Ticket } from '../domain/ticket'
import type { Classification } from '../integrations/ai-client'
import { TriageService } from './triage-service'

const ticket: Ticket = {
  id: 't1', title: 'Fatura urgente', description: 'Cobrança em dobro', status: 'open', category: null, priority: null,
  triageStatus: 'pending', customerId: 'c1', assigneeId: null, createdAt: new Date(), updatedAt: new Date(),
}

describe('TriageService', () => {
  it('marca done com a classificação', async () => {
    const updates: unknown[] = []
    const service = new TriageService({
      async findPendingTriage() { return [ticket] },
      async update(_id, data) { updates.push(data); return { ...ticket, ...data } },
    }, {
      async classifyTicket(): Promise<Classification> { return { category: 'billing', priority: 'urgent' } },
      async suggestReply() { return '' },
    })
    await service.runOnce()
    expect(updates).toEqual([{ category: 'billing', priority: 'urgent', triageStatus: 'done' }])
  })

  it('marca failed quando a classificação lança', async () => {
    const updates: unknown[] = []
    const service = new TriageService({
      async findPendingTriage() { return [{ ...ticket, title: '[falha-ia] ticket' }] },
      async update(_id, data) { updates.push(data); return { ...ticket, ...data } },
    }, {
      async classifyTicket() { throw new Error('classificacao falhou') },
      async suggestReply() { return '' },
    })
    await service.runOnce()
    expect(updates).toEqual([{ triageStatus: 'failed' }])
  })
})
