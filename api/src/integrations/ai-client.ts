import OpenAI from 'openai'
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../domain/ticket'
import type { TicketCategory, TicketPriority } from '../domain/ticket'

export type Classification = { category: TicketCategory; priority: TicketPriority }
export type TicketInput = { title: string; description: string }
export type AiClient = {
  classifyTicket(ticket: TicketInput): Promise<Classification>
  suggestReply(input: { customerName: string; title: string; description: string }): Promise<string>
}

const MODEL = 'gpt-4o-mini'

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function containsAny(text: string, words: string[]) {
  return words.some((word) => text.includes(word))
}

export function classifyFake(ticket: TicketInput): Classification {
  if (ticket.title.toLowerCase().includes('[falha-ia]')) throw new Error('classificacao falhou')
  const text = normalize(`${ticket.title} ${ticket.description}`)
  let category: TicketCategory = 'other'
  if (containsAny(text, ['fatura', 'cobranca', 'boleto', 'pagamento', 'reembolso'])) category = 'billing'
  else if (containsAny(text, ['senha', 'login', 'acesso', 'conta bloqueada'])) category = 'account'
  else if (containsAny(text, ['erro', 'bug', 'falha', 'nao funciona', 'travou'])) category = 'technical'
  let priority: TicketPriority = 'medium'
  if (containsAny(text, ['urgente', 'fora do ar', 'parado'])) priority = 'urgent'
  else if (containsAny(text, ['nao consigo', 'bloquead'])) priority = 'high'
  else if (containsAny(text, ['duvida', 'sugestao'])) priority = 'low'
  return { category, priority }
}

export function suggestReplyFake(input: { customerName: string; title: string }) {
  return `Olá, ${input.customerName}! Recebemos o seu chamado "${input.title}" e a nossa equipe já está analisando.`
}

function createOpenAiClient(apiKey: string) {
  return new OpenAI({ apiKey })
}

export function createAiClient(options: { mode: 'fake' | 'openai'; apiKey: string }): AiClient {
  return {
    async classifyTicket(ticket) {
      if (options.mode === 'fake') return classifyFake(ticket)
      const completion = await createOpenAiClient(options.apiKey).chat.completions.create({
        model: MODEL,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `Você classifica chamados de suporte. Responda só com JSON no formato {"category": "...", "priority": "..."}. category: ${TICKET_CATEGORIES.join(', ')}. priority: ${TICKET_PRIORITIES.join(', ')}.` },
          { role: 'user', content: `Título: ${ticket.title}\n\nDescrição: ${ticket.description}` },
        ],
      })
      const data: unknown = JSON.parse(completion.choices[0].message.content || '{}')
      if (!data || typeof data !== 'object' || !('category' in data) || !('priority' in data)
        || !TICKET_CATEGORIES.includes(data.category as TicketCategory) || !TICKET_PRIORITIES.includes(data.priority as TicketPriority)) {
        throw new Error('resposta da IA fora do formato')
      }
      return { category: data.category as TicketCategory, priority: data.priority as TicketPriority }
    },
    async suggestReply(input) {
      if (options.mode === 'fake') return suggestReplyFake(input)
      const completion = await createOpenAiClient(options.apiKey).chat.completions.create({
        model: MODEL,
        messages: [
          { role: 'system', content: 'Você é um atendente de suporte educado. Escreva uma resposta curta em português.' },
          { role: 'user', content: `Cliente: ${input.customerName}\nTítulo: ${input.title}\n\n${input.description}` },
        ],
      })
      return completion.choices[0].message.content || ''
    },
  }
}
