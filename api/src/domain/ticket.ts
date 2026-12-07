export type Role = 'customer' | 'agent' | 'admin'

export type TicketStatus = 'open' | 'in_progress' | 'resolved'

export type TicketCategory = 'billing' | 'technical' | 'account' | 'other'

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'

type TriageStatus = 'pending' | 'done' | 'failed'

export type User = {
  id: string
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: Date
}

export type SerializedUser = Pick<User, 'id' | 'name' | 'email' | 'role'>

export const TICKET_STATUSES: TicketStatus[] = ['open', 'in_progress', 'resolved']
export const TICKET_CATEGORIES: TicketCategory[] = ['billing', 'technical', 'account', 'other']
export const TICKET_PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'urgent']

export interface Ticket {
  id: string
  title: string
  description: string
  status: TicketStatus
  category: TicketCategory | null
  priority: TicketPriority | null
  triageStatus: TriageStatus
  customerId: string
  assigneeId: string | null
  createdAt: Date
  updatedAt: Date
}

export interface CurrentUser {
  id: string
  role: Role
}

type Reply = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: Date
}

export type ReplyWithAuthor = Reply & { author: Pick<User, 'id' | 'name' | 'role'> }

export type Attachment = {
  id: string
  ticketId: string
  uploaderId: string
  originalName: string
  storedName: string
  mimeType: string
  sizeBytes: number
  createdAt: Date
}

export type TicketWithDetails = Ticket & { replies: ReplyWithAuthor[]; attachments: Attachment[] }

export type UploadedFile = {
  size: number
  mimetype: string
  originalname: string
  buffer: Buffer
}
