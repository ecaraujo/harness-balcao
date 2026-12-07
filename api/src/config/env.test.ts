import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'
import { requireCopyConfig } from './required'

describe('parseEnv', () => {
  it('não exige variáveis de cópia ao importar a configuração', () => {
    const config = parseEnv({})
    expect(config.PORT).toBeUndefined()
    expect(config.AI_MODE).toBe('fake')
    expect(config.DATABASE_URL).toBe('')
    expect(config.CORS_ORIGIN).toBeUndefined()
    expect(config.UPLOAD_DIR).toBeUndefined()
    expect(() => requireCopyConfig(config)).toThrow('suba a cópia com npm run up')
  })

  it('trata string vazia como ausência e respeita openai', () => {
    expect(parseEnv({ PORT: '', JWT_SECRET: '', AI_MODE: '', UPLOAD_DIR: '' }).PORT).toBeUndefined()
    expect(parseEnv({ AI_MODE: 'openai', OPENAI_API_KEY: 'key' })).toMatchObject({ AI_MODE: 'openai', OPENAI_API_KEY: 'key' })
  })

  it('aceita a configuração própria de uma cópia', () => {
    const config = parseEnv({ PORT: '4400', UPLOAD_DIR: '/srv/copia-a/uploads', CORS_ORIGIN: 'http://exemplo.test' })
    expect(config).toMatchObject({
      PORT: 4400,
      UPLOAD_DIR: '/srv/copia-a/uploads',
      CORS_ORIGIN: 'http://exemplo.test',
    })
    expect(requireCopyConfig(config)).toMatchObject({ PORT: 4400, UPLOAD_DIR: '/srv/copia-a/uploads', CORS_ORIGIN: 'http://exemplo.test' })
  })
})
