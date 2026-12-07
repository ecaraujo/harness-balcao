import { PrismaClient } from '@prisma/client'
import { config } from '../config/env'

if (!config.DATABASE_URL) throw new Error('DATABASE_URL não configurada')

export const prisma = new PrismaClient({
  datasources: { db: { url: config.DATABASE_URL } },
  log: config.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
})
