import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMetrics } from '../../../src/model/dashboard/metricApi.ts'
import { callServer } from '../../../src/api/callServer.ts'

vi.mock('../../../src/api/callServer.ts')

const metrics = [{ metric_id: 'hires', name: '입사' }]

describe('metricApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { metrics } })
  })

  it('지표 목록을 받는다', async () => {
    await expect(getMetrics()).resolves.toEqual(metrics)
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/admin/dashboard/metrics' }),
    )
  })
})
