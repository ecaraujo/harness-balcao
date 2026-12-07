import type { AppConfig } from './env'

export type CopyConfig = AppConfig & {
  PORT: number
  UPLOAD_DIR: string
  CORS_ORIGIN: string
}

export function requireCopyConfig(config: AppConfig): CopyConfig {
  const missing: string[] = []
  if (!Number.isInteger(config.PORT) || (config.PORT ?? 0) < 1) missing.push('PORT')
  if (!config.UPLOAD_DIR?.trim()) missing.push('UPLOAD_DIR')
  if (!config.CORS_ORIGIN?.trim()) missing.push('CORS_ORIGIN')
  if (missing.length) {
    throw new Error(`${missing.join(', ')} ausente ou inválido: suba a cópia com npm run up`)
  }
  return config as CopyConfig
}
