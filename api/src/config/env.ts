export type AppConfig = {
  DATABASE_URL: string
  NODE_ENV: 'development' | 'test' | 'production'
  PORT: number | undefined
  JWT_SECRET: string
  AI_MODE: 'fake' | 'openai'
  OPENAI_API_KEY: string
  UPLOAD_DIR: string | undefined
  CORS_ORIGIN: string | undefined
  TRIAGE_INTERVAL_MS: number
}

export function parseEnv(source: NodeJS.ProcessEnv): AppConfig {
  const nodeEnv = source.NODE_ENV
  return {
    DATABASE_URL: source.DATABASE_URL || '',
    NODE_ENV: nodeEnv === 'test' || nodeEnv === 'production' ? nodeEnv : 'development',
    PORT: source.PORT ? Number(source.PORT) : undefined,
    JWT_SECRET: source.JWT_SECRET || 'dev-secret',
    AI_MODE: source.AI_MODE === 'openai' ? 'openai' : 'fake',
    OPENAI_API_KEY: source.OPENAI_API_KEY || '',
    UPLOAD_DIR: source.UPLOAD_DIR || undefined,
    CORS_ORIGIN: source.CORS_ORIGIN || undefined,
    TRIAGE_INTERVAL_MS: Number(source.TRIAGE_INTERVAL_MS) || 2000,
  }
}

export const config = parseEnv(process.env)
