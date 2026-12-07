import jwt, { type JwtPayload } from 'jsonwebtoken'
import type { CurrentUser, Role } from '../domain/ticket'

export class TokenService {
  constructor(private secret: string) {}

  sign(user: { id: string; role: Role }) {
    return jwt.sign({ sub: user.id, role: user.role }, this.secret, { expiresIn: '8h' })
  }

  verify(token: string): CurrentUser {
    const payload = jwt.verify(token, this.secret)
    if (typeof payload === 'string') throw new Error('Token inválido')
    const typedPayload = payload as JwtPayload & { role?: Role }
    if (typeof typedPayload.sub !== 'string' || !['customer', 'agent', 'admin'].includes(String(typedPayload.role))) {
      throw new Error('Token inválido')
    }
    return { id: typedPayload.sub, role: typedPayload.role as Role }
  }
}
