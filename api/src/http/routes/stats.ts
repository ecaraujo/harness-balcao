import { Router } from 'express'
import type { StatsService } from '../../services/stats-service'
import { asyncHandler } from '../errors'
import type { AuthMiddleware } from '../middlewares/auth'

export function createStatsRoutes(deps: { stats: StatsService; auth: AuthMiddleware }) {
  const router = Router()
  router.get('/', deps.auth.requireAuth, deps.auth.requireRole('admin'), asyncHandler(async (_req, res) => {
    res.json(await deps.stats.getStats())
  }))
  return router
}
