import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@balcao.dev' },
    create: {
      name: 'Admin',
      email: 'admin@balcao.dev',
      passwordHash: adminPasswordHash,
      role: 'admin',
    },
    update: {
      name: 'Admin',
      role: 'admin',
      passwordHash: adminPasswordHash,
    },
  })

  const agentPasswordHash = await bcrypt.hash('Agente@123', 10)
  const agent = await prisma.user.upsert({
    where: { email: 'agente@balcao.dev' },
    create: {
      name: 'Ana Atendente',
      email: 'agente@balcao.dev',
      passwordHash: agentPasswordHash,
      role: 'agent',
    },
    update: {
      name: 'Ana Atendente',
      role: 'agent',
      passwordHash: agentPasswordHash,
    },
  })

  const customerPasswordHash = await bcrypt.hash('Cliente@123', 10)
  const customer = await prisma.user.upsert({
    where: { email: 'cliente@balcao.dev' },
    create: {
      name: 'Carlos Cliente',
      email: 'cliente@balcao.dev',
      passwordHash: customerPasswordHash,
      role: 'customer',
    },
    update: {
      name: 'Carlos Cliente',
      role: 'customer',
      passwordHash: customerPasswordHash,
    },
  })

  const firstTicket = await prisma.ticket.findFirst({
    where: {
      title: 'Não consigo emitir a segunda via do boleto',
      customerId: customer.id,
    },
  })
  if (!firstTicket) {
    await prisma.ticket.create({
      data: {
        title: 'Não consigo emitir a segunda via do boleto',
        description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
        customerId: customer.id,
      },
    })
  }

  const secondTicket = await prisma.ticket.findFirst({
    where: {
      title: 'Erro ao salvar o perfil',
      customerId: customer.id,
    },
  })
  if (!secondTicket) {
    await prisma.ticket.create({
      data: {
        title: 'Erro ao salvar o perfil',
        description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
        status: 'in_progress',
        category: 'technical',
        priority: 'medium',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
        },
      },
    })
  }

  const thirdTicket = await prisma.ticket.findFirst({
    where: {
      title: 'Dúvida sobre troca de senha',
      customerId: customer.id,
    },
  })
  if (!thirdTicket) {
    await prisma.ticket.create({
      data: {
        title: 'Dúvida sobre troca de senha',
        description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
        status: 'resolved',
        category: 'account',
        priority: 'low',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [
            { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
            { authorId: customer.id, body: 'Obrigado!' },
          ],
        },
      },
    })
  }

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
