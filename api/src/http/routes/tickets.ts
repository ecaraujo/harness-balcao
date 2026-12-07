import { Router } from 'express'
import multer from 'multer'
import { asyncHandler } from '../errors'
import type { AuthMiddleware } from '../middlewares/auth'
import { currentUser } from '../middlewares/auth'
import type { AttachmentService } from '../../services/attachment-service'
import type { SuggestionService } from '../../services/suggestion-service'
import type { TicketService } from '../../services/ticket-service'
import type { ReplyWithAuthor, Ticket, TicketWithDetails } from '../../domain/ticket'

function toTicketJson(ticket: Ticket) {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    category: ticket.category,
    priority: ticket.priority,
    triageStatus: ticket.triageStatus,
    customerId: ticket.customerId,
    assigneeId: ticket.assigneeId,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  }
}

function toReplyJson(reply: ReplyWithAuthor) {
  return {
    id: reply.id,
    ticketId: reply.ticketId,
    authorId: reply.authorId,
    body: reply.body,
    createdAt: reply.createdAt.toISOString(),
    author: reply.author,
  }
}

function toDetailJson(ticket: TicketWithDetails) {
  return { ...toTicketJson(ticket), replies: ticket.replies.map(toReplyJson), attachments: ticket.attachments }
}

export function createTicketRoutes(deps: {
  tickets: TicketService
  attachments: AttachmentService
  suggestions: SuggestionService
  auth: AuthMiddleware
}) {
  const router = Router()
  const upload = multer({ storage: multer.memoryStorage() })
  router.use(deps.auth.requireAuth)
  router.get('/', asyncHandler(async (req, res) => {
    const result = await deps.tickets.list(currentUser(res), { status: req.query.status, page: req.query.page })
    res.json({ ...result, items: result.items.map(toTicketJson) })
  }))
  router.post('/', asyncHandler(async (req, res) => {
    const ticket = await deps.tickets.create(currentUser(res), req.body)
    res.status(201).json(toTicketJson(ticket))
  }))
  router.get('/:id', asyncHandler(async (req, res) => {
    const ticket = await deps.tickets.getDetails(currentUser(res), req.params.id)
    if (!ticket) throw new Error('Chamado não encontrado')
    res.json(toDetailJson(ticket))
  }))
  router.post('/:id/assign', asyncHandler(async (req, res) => {
    res.json(toTicketJson(await deps.tickets.assign(currentUser(res), req.params.id)))
  }))
  router.post('/:id/resolve', asyncHandler(async (req, res) => {
    res.json(toTicketJson(await deps.tickets.resolve(currentUser(res), req.params.id)))
  }))
  router.post('/:id/replies', asyncHandler(async (req, res) => {
    res.status(201).json(toReplyJson(await deps.tickets.addReply(currentUser(res), req.params.id, req.body)))
  }))
  router.post('/:id/attachments', upload.single('file'), asyncHandler(async (req, res) => {
    res.status(201).json(await deps.attachments.upload(currentUser(res), req.params.id, req.file))
  }))
  router.post('/:id/suggest-reply', asyncHandler(async (req, res) => {
    res.json({ suggestion: await deps.suggestions.suggest(currentUser(res), req.params.id) })
  }))
  return router
}
