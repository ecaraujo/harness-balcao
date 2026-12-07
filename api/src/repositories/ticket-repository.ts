import { prisma } from './prisma'
import type { Prisma } from '@prisma/client'
import type { Ticket, TicketStatus, TicketWithDetails, TicketCategory, TicketPriority } from '../domain/ticket'

export type TicketFilter = {
  customerId?: string
  status?: TicketStatus
}

export type TicketUpdate = Partial<Pick<Ticket, 'status' | 'assigneeId' | 'category' | 'priority' | 'triageStatus'>>

type SeedTicketInput = {
  title: string
  description: string
  customerId: string
  status?: TicketStatus
  category?: TicketCategory
  priority?: TicketPriority
  triageStatus?: 'pending' | 'done' | 'failed'
  assigneeId?: string
  reply?: { authorId: string; body: string }
  replies?: Array<{ authorId: string; body: string }>
}

export interface TicketRepository {
  create(data: { title: string; description: string; customerId: string }): Promise<Ticket>
  findById(id: string): Promise<Ticket | null>
  findByIdWithDetails(id: string): Promise<TicketWithDetails | null>
  findPendingTriage(limit: number): Promise<Ticket[]>
  countBy(field: 'status' | 'category' | 'priority'): Promise<Array<{ key: string | null; count: number }>>
  findByTitleAndCustomer(title: string, customerId: string): Promise<Ticket | null>
  createSeed(data: SeedTicketInput): Promise<Ticket>
  list(filter: TicketFilter, page: number, pageSize: number): Promise<{ items: Ticket[]; total: number }>
  update(id: string, data: TicketUpdate): Promise<Ticket>
}

class PrismaTicketRepository implements TicketRepository {
  create(data: { title: string; description: string; customerId: string }) {
    return prisma.ticket.create({ data })
  }

  findById(id: string) {
    return prisma.ticket.findUnique({ where: { id } })
  }

  findByIdWithDetails(id: string) {
    return prisma.ticket.findUnique({
      where: { id },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { id: true, name: true, role: true } } },
        },
        attachments: { orderBy: { createdAt: 'asc' } },
      },
    }) as Promise<TicketWithDetails | null>
  }

  async list(filter: TicketFilter, page: number, pageSize: number) {
    const where: Prisma.TicketWhereInput = {}
    if (filter.customerId) where.customerId = filter.customerId
    if (filter.status) where.status = filter.status
    const [items, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.ticket.count({ where }),
    ])
    return { items, total }
  }

  findPendingTriage(limit: number) {
    return prisma.ticket.findMany({ where: { triageStatus: 'pending' }, orderBy: { createdAt: 'asc' }, take: limit })
  }

  findByTitleAndCustomer(title: string, customerId: string) {
    return prisma.ticket.findFirst({ where: { title, customerId } })
  }

  createSeed(data: SeedTicketInput) {
    const { reply, replies, customerId, assigneeId, ...ticket } = data
    return prisma.ticket.create({
      data: {
        ...ticket,
        customer: { connect: { id: customerId } },
        ...(assigneeId ? { assignee: { connect: { id: assigneeId } } } : {}),
        ...((replies || (reply ? [reply] : [])).length ? { replies: { create: replies || [reply!] } } : {}),
      },
    })
  }

  async countBy(field: 'status' | 'category' | 'priority') {
    if (field === 'status') {
      const rows = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
      return rows.map((row) => ({ key: row.status, count: row._count._all }))
    }
    if (field === 'category') {
      const rows = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
      return rows.map((row) => ({ key: row.category, count: row._count._all }))
    }
    const rows = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.priority, count: row._count._all }))
  }

  update(id: string, data: TicketUpdate) {
    return prisma.ticket.update({ where: { id }, data })
  }
}

export const ticketRepository = new PrismaTicketRepository()
