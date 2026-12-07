import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('usa os padrões sem variáveis', () => {
    const config = parseEnv({})
    expect(config.PORT).toBe(4000)
    expect(config.AI_MODE).toBe('fake')
    expect(config.DATABASE_URL).toBe('')
    expect(config.CORS_ORIGIN).toBe('http://localhost:5173')
  })

  it('trata string vazia como ausência e respeita openai', () => {
    expect(parseEnv({ PORT: '', JWT_SECRET: '', AI_MODE: '', UPLOAD_DIR: '' }).PORT).toBe(4000)
    expect(parseEnv({ AI_MODE: 'openai', OPENAI_API_KEY: 'key' })).toMatchObject({ AI_MODE: 'openai', OPENAI_API_KEY: 'key' })
  })
})
