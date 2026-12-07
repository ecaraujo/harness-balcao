import type { User } from '../domain/ticket'
import type { User as PrismaUser } from '@prisma/client'
import { prisma } from './prisma'

export type NewUser = {
  name: string
  email: string
  passwordHash: string
  role?: 'customer' | 'agent' | 'admin'
}

export interface UserRepository {
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  create(data: NewUser): Promise<User>
  upsertSeed(data: Required<NewUser>): Promise<User>
}

class PrismaUserRepository implements UserRepository {
  findById(id: string) {
    return prisma.user.findUnique({ where: { id } })
  }

  findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } }) as Promise<PrismaUser | null> as Promise<User | null>
  }

  create(data: NewUser) {
    return prisma.user.create({ data }) as Promise<PrismaUser> as Promise<User>
  }

  upsertSeed(data: Required<NewUser>) {
    return prisma.user.upsert({ where: { email: data.email }, create: data, update: { ...data } }) as Promise<PrismaUser> as Promise<User>
  }
}

export const userRepository = new PrismaUserRepository()
