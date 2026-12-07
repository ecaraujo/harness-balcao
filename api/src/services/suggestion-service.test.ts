import { describe, expect, it } from 'vitest'
import { AppError } from '../domain/errors'
import type { Ticket } from '../domain/ticket'
import { SuggestionService } from './suggestion-service'

const ticket: Ticket = {
  id: 't1', title: 'Erro no login', description: 'Não consigo entrar na minha conta', status: 'open', category: null,
  priority: null, triageStatus: 'pending', customerId: 'c1', assigneeId: null,
  createdAt: new Date(), updatedAt: new Date(),
}

describe('SuggestionService', () => {
  it('nega cliente antes de procurar chamado', async () => {
    let lookedUp = false
    const service = new SuggestionService(
      { async findById() { lookedUp = true; return null } },
      { async findById() { return null } },
      { async suggestReply() { return '' } },
    )
    await expect(service.suggest({ id: 'c1', role: 'customer' }, 'missing')).rejects.toMatchObject({ status: 403, code: 'forbidden' })
    expect(lookedUp).toBe(false)
  })

  it('responde 404 depois de autorizar a role', async () => {
    const service = new SuggestionService(
      { async findById() { return null } },
      { async findById() { return null } },
      { async suggestReply() { return '' } },
    )
    await expect(service.suggest({ id: 'a1', role: 'agent' }, 'missing')).rejects.toBeInstanceOf(AppError)
  })

  it('usa a resposta fake e o nome fallback', async () => {
    const service = new SuggestionService(
      { async findById() { return ticket } },
      { async findById() { return null } },
      { async suggestReply(input) { return `Olá, ${input.customerName}! Recebemos o seu chamado "${input.title}" e a nossa equipe já está analisando.` } },
    )
    await expect(service.suggest({ id: 'a1', role: 'agent' }, 't1')).resolves.toBe(
      'Olá, cliente! Recebemos o seu chamado "Erro no login" e a nossa equipe já está analisando.',
    )
  })
})
