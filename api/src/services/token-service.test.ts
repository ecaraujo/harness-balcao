import { describe, expect, it } from 'vitest'
import { TokenService } from './token-service'

describe('TokenService', () => {
  it('assina e verifica usuário', () => {
    const tokens = new TokenService('segredo')
    expect(tokens.verify(tokens.sign({ id: 'u1', role: 'agent' }))).toEqual({ id: 'u1', role: 'agent' })
  })

  it('rejeita token inválido', () => {
    expect(() => new TokenService('segredo').verify('token-inválido')).toThrow()
  })
})
