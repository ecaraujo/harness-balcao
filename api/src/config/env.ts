export type AppConfig = {
  DATABASE_URL: string
  NODE_ENV: 'development' | 'test' | 'production'
  PORT: number
  JWT_SECRET: string
  AI_MODE: 'fake' | 'openai'
  OPENAI_API_KEY: string
  UPLOAD_DIR: string
  CORS_ORIGIN: string
  TRIAGE_INTERVAL_MS: number
}

export function parseEnv(source: NodeJS.ProcessEnv): AppConfig {
  const nodeEnv = source.NODE_ENV
  return {
    DATABASE_URL: source.DATABASE_URL || '',
    NODE_ENV: nodeEnv === 'test' || nodeEnv === 'production' ? nodeEnv : 'development',
    PORT: Number(source.PORT) || 4000,
    JWT_SECRET: source.JWT_SECRET || 'dev-secret',
    AI_MODE: source.AI_MODE === 'openai' ? 'openai' : 'fake',
    OPENAI_API_KEY: source.OPENAI_API_KEY || '',
    UPLOAD_DIR: source.UPLOAD_DIR || '/tmp/balcao/uploads',
    CORS_ORIGIN: source.CORS_ORIGIN || 'http://localhost:5173',
    TRIAGE_INTERVAL_MS: Number(source.TRIAGE_INTERVAL_MS) || 2000,
  }
}

export const config = parseEnv(process.env)
