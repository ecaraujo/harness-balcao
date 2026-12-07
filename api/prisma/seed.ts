import bcrypt from 'bcryptjs'
import { prisma } from '../src/repositories/prisma'
import { ticketRepository } from '../src/repositories/ticket-repository'
import { userRepository } from '../src/repositories/user-repository'

async function createSampleTicket(data: Parameters<typeof ticketRepository.createSeed>[0]) {
  const existing = await ticketRepository.findByTitleAndCustomer(data.title, data.customerId)
  if (!existing) await ticketRepository.createSeed(data)
}

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10)
  const admin = await userRepository.upsertSeed({ name: 'Admin', email: 'admin@balcao.dev', passwordHash: adminPasswordHash, role: 'admin' })
  const agentPasswordHash = await bcrypt.hash('Agente@123', 10)
  const agent = await userRepository.upsertSeed({ name: 'Ana Atendente', email: 'agente@balcao.dev', passwordHash: agentPasswordHash, role: 'agent' })
  const customerPasswordHash = await bcrypt.hash('Cliente@123', 10)
  const customer = await userRepository.upsertSeed({ name: 'Carlos Cliente', email: 'cliente@balcao.dev', passwordHash: customerPasswordHash, role: 'customer' })

  await createSampleTicket({
    title: 'Não consigo emitir a segunda via do boleto',
    description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
    customerId: customer.id,
  })
  await createSampleTicket({
    title: 'Erro ao salvar o perfil',
    description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
    status: 'in_progress', category: 'technical', priority: 'medium', triageStatus: 'done',
    customerId: customer.id, assigneeId: agent.id,
    reply: { authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' },
  })
  await createSampleTicket({
    title: 'Dúvida sobre troca de senha',
    description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
    status: 'resolved', category: 'account', priority: 'low', triageStatus: 'done',
    customerId: customer.id, assigneeId: agent.id,
    replies: [
      { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
      { authorId: customer.id, body: 'Obrigado!' },
    ],
  })

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

void main().catch(async (err: unknown) => {
  console.error(err)
  await prisma.$disconnect()
  process.exitCode = 1
}).finally(() => prisma.$disconnect())
