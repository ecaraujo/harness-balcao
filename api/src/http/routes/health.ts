import { Router } from 'express'
export function createHealthRoutes(health: { pingDatabase(): Promise<void> }) {
  const router = Router()
  router.get('/', async (_req, res) => {
    try {
      await health.pingDatabase()
      res.json({ status: 'ok', db: 'ok' })
    } catch (err) {
      console.log('health: banco fora', err)
      res.status(503).json({ error: 'db_unavailable', message: 'Banco de dados não responde' })
    }
  })
  return router
}
