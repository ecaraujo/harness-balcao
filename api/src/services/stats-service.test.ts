import { describe, expect, it } from 'vitest'
import { StatsService } from './stats-service'

describe('StatsService', () => {
  it('preserva as chaves, a ordem e agrupa valores nulos como untriaged', async () => {
    const service = new StatsService({
      async countBy(field) {
        if (field === 'status') return [{ key: 'open', count: 2 }]
        if (field === 'category') return [{ key: null, count: 3 }, { key: 'billing', count: 1 }]
        return [{ key: null, count: 4 }, { key: 'urgent', count: 2 }]
      },
    })
    const stats = await service.getStats()
    expect(Object.keys(stats.byStatus)).toEqual(['open', 'in_progress', 'resolved'])
    expect(Object.keys(stats.byCategory)).toEqual(['billing', 'technical', 'account', 'other', 'untriaged'])
    expect(Object.keys(stats.byPriority)).toEqual(['low', 'medium', 'high', 'urgent', 'untriaged'])
    expect(stats.byCategory).toMatchObject({ billing: 1, untriaged: 3 })
    expect(stats.byPriority).toMatchObject({ urgent: 2, untriaged: 4 })
  })
})
