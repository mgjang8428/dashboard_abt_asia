import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../../src/api/apiError.ts'
import { getMetrics, type MetricOption } from '../../../../../../src/model/dashboard/metricApi.ts'
import {
  createWidgetFormStore,
  findRemovedMetricId,
} from '../../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts'

vi.mock('../../../../../../src/model/dashboard/metricApi.ts')

const metrics: MetricOption[] = [
  { metric_id: 'headcount_total', name: '총 인원' },
  { metric_id: 'hires', name: '입사' },
]

/** 지표 목록을 불러온 창. */
async function opened(title: string, metricId: string | null, save: Parameters<typeof createWidgetFormStore>[2]) {
  const store = createWidgetFormStore(title, metricId, save)
  await store.getState().loadMetrics()
  return store
}

/** 원하는 때에 끝내는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

describe('useWidgetForm', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getMetrics).mockResolvedValue(metrics)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['', '   '])('제목이 "%s"이면 보내지 않는다', async (title) => {
    const save = vi.fn()
    const close = vi.fn()

    const store = await opened(title, null, save)
    await store.getState().submit(close)

    expect(save).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('저장하는 동안 다시 눌러도 한 번만 보내고, 성공한 뒤에 창을 닫는다', async () => {
    let finish!: () => void
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const close = vi.fn()
    const store = await opened('', null, save)
    store.getState().change('월별 인원')
    store.getState().changeMetric('hires')

    const first = store.getState().submit(close)
    await store.getState().submit(close)
    expect(store.getState().saving).toBe(true)
    expect(close).not.toHaveBeenCalled()
    finish()
    await first

    expect(save).toHaveBeenCalledExactlyOnceWith('월별 인원', 'hires')
    expect(close).toHaveBeenCalledTimes(1)
    expect(store.getState().saving).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', '칸이 없습니다'), '칸이 없습니다'],
    ['기본 안내', new Error('실패'), '저장하지 못했습니다. 다시 시도해 주세요'],
  ])('실패하면 창을 닫지 않고 적은 내용을 두며 %s를 남긴다', async (_name, error, message) => {
    const close = vi.fn()
    const store = await opened('퇴사율', 'hires', vi.fn().mockRejectedValue(error))

    await store.getState().submit(close)

    expect(close).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ title: '퇴사율', metricId: 'hires', saving: false, error: message })
  })

  it.each([
    ['추가할 때는 "고르지 않음"이 null로', null],
    ['수정할 때는 지금 지표가 그대로', 'hires'],
    ['목록에서 뺀 지표도 원래 코드가 그대로', 'removed_metric'],
  ])('%s 담긴다', async (_name, metricId) => {
    const save = vi.fn().mockResolvedValue(undefined)
    const store = await opened('인원', metricId, save)

    await store.getState().submit(vi.fn())

    expect(save).toHaveBeenCalledExactlyOnceWith('인원', metricId)
  })

  it('고른 지표가 요청에 담기고, "고르지 않음"으로 되돌리면 null이 담긴다', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const store = await opened('인원', null, save)

    store.getState().changeMetric('headcount_total')
    await store.getState().submit(vi.fn())
    store.getState().changeMetric('')
    await store.getState().submit(vi.fn())

    expect(save.mock.calls).toEqual([
      ['인원', 'headcount_total'],
      ['인원', null],
    ])
  })

  it('지표 목록을 불러오는 중에는 제목은 적을 수 있지만 보내지 않는다', async () => {
    const slow = deferred<MetricOption[]>()
    vi.mocked(getMetrics).mockReturnValue(slow.promise)
    const save = vi.fn()
    const store = createWidgetFormStore('', 'hires', save)
    const loading = store.getState().loadMetrics()

    store.getState().change('인원')
    await store.getState().submit(vi.fn())

    expect(save).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ title: '인원', metrics: null, metricsError: null })
    slow.resolve(metrics)
    await loading
    expect(store.getState().metrics).toEqual(metrics)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(403, 'CODE', '관리자만 사용할 수 있습니다'), '관리자만 사용할 수 있습니다'],
    ['기본 안내', new Error('실패'), '지표를 불러오지 못했습니다'],
  ])('지표를 불러오지 못하면 %s를 남기고 보내지 않으며, 다시 시도하면 적은 제목으로 저장한다', async (_name, error, message) => {
    vi.mocked(getMetrics).mockRejectedValueOnce(error)
    const save = vi.fn().mockResolvedValue(undefined)
    const store = await opened('', 'hires', save)
    store.getState().change('인원')

    await store.getState().submit(vi.fn())
    expect(save).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ metrics: null, metricsError: message })

    await store.getState().loadMetrics()
    expect(store.getState()).toMatchObject({ title: '인원', metricId: 'hires', metrics, metricsError: null })
    await store.getState().submit(vi.fn())
    expect(save).toHaveBeenCalledExactlyOnceWith('인원', 'hires')
  })

  it.each([
    ['성공', (request: ReturnType<typeof deferred<MetricOption[]>>) => request.resolve([])],
    ['실패', (request: ReturnType<typeof deferred<MetricOption[]>>) => request.reject(new Error('실패'))],
  ])('늦게 온 이전 응답(%s)은 버린다', async (_name, finish) => {
    const slow = deferred<MetricOption[]>()
    vi.mocked(getMetrics).mockReturnValueOnce(slow.promise)
    const store = createWidgetFormStore('', null, vi.fn())

    const first = store.getState().loadMetrics()
    await store.getState().loadMetrics()
    finish(slow)
    await first

    expect(store.getState()).toMatchObject({ metrics, metricsError: null })
  })

  it('저장된 지표가 불러온 목록에 없을 때만 뺀 지표로 본다', () => {
    expect(findRemovedMetricId(metrics, 'removed_metric')).toBe('removed_metric')
    expect(findRemovedMetricId(metrics, 'hires')).toBeNull()
    expect(findRemovedMetricId(metrics, null)).toBeNull()
    expect(findRemovedMetricId(null, 'removed_metric')).toBeNull()
  })
})
