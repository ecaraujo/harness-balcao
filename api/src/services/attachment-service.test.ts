import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AttachmentService } from './attachment-service'
import { AppError } from '../domain/errors'
import type { Attachment, CurrentUser, Ticket, UploadedFile } from '../domain/ticket'
import type { AttachmentRepository } from '../repositories/attachment-repository'

const directories: string[] = []
function directory() {
  const path = mkdtempSync(join(tmpdir(), 'balcao-attachment-test-'))
  directories.push(path)
  return path
}

afterEach(() => {
  directories.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true }))
})

const customer: CurrentUser = { id: 'c1', role: 'customer' }
const ticket: Ticket = {
  id: 't1', title: 'Teste', description: 'Descrição longa do chamado', status: 'open', category: null,
  priority: null, triageStatus: 'pending', customerId: 'c1', assigneeId: null,
  createdAt: new Date(), updatedAt: new Date(),
}

function fakeTicketService() {
  return {
    async getById(user: CurrentUser, id: string) {
      if (id !== ticket.id || (user.role === 'customer' && user.id !== ticket.customerId)) {
        throw new AppError(404, 'not_found', 'Chamado não encontrado')
      }
      return ticket
    },
  }
}

function fakeAttachmentRepository(): AttachmentRepository {
  return {
    async create(data) {
      return { id: 'att1', createdAt: new Date(), ...data }
    },
    async findById(): Promise<Attachment | null> {
      return null
    },
  }
}

const plainFile: UploadedFile = { size: 10, mimetype: 'text/plain', originalname: 'a.txt', buffer: Buffer.from('teste') }

describe('AttachmentService', () => {
  it('exige arquivo depois de validar o chamado', async () => {
    const service = new AttachmentService(fakeAttachmentRepository(), fakeTicketService(), directory())
    await expect(service.upload(customer, 't1', undefined)).rejects.toMatchObject({ status: 422, code: 'validation_error' })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    const service = new AttachmentService(fakeAttachmentRepository(), fakeTicketService(), directory())
    await expect(service.upload(customer, 't1', { ...plainFile, size: 5 * 1024 * 1024 + 1 }))
      .rejects.toMatchObject({ status: 413, code: 'file_too_large' })
  })

  it('recusa tipo não suportado', async () => {
    const service = new AttachmentService(fakeAttachmentRepository(), fakeTicketService(), directory())
    await expect(service.upload(customer, 't1', { ...plainFile, mimetype: 'image/gif' }))
      .rejects.toMatchObject({ status: 415, code: 'unsupported_type' })
  })

  it('não deixa outro cliente enviar', async () => {
    const service = new AttachmentService(fakeAttachmentRepository(), fakeTicketService(), directory())
    await expect(service.upload({ id: 'c2', role: 'customer' }, 't1', undefined)).rejects.toMatchObject({ status: 404 })
  })

  it('persiste o arquivo e retorna o registro do anexo', async () => {
    const service = new AttachmentService(fakeAttachmentRepository(), fakeTicketService(), directory())
    await expect(service.upload(customer, 't1', plainFile)).resolves.toMatchObject({ originalName: 'a.txt', sizeBytes: 10 })
  })
})
