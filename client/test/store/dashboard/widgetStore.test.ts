import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { createWidget, deleteWidget, getWidgets, updateWidget, type Widget } from '../../../src/model/dashboard/widgetApi.ts'
import { createWidgetStore } from '../../../src/store/dashboard/widgetStore.ts'

vi.mock('../../../src/model/dashboard/widgetApi.ts')

const noMetric = { metric_id: null, metric: null }
const widgets: Widget[] = [{ widget_id: 1, title: '월별 인원', updated_at: '2026-12-30T10:00:00+09:00', ...noMetric }]

/** 원하는 때에 응답하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve
  })
  return { promise, resolve }
}

describe('widgetStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getWidgets).mockResolvedValue(widgets)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('처음에는 불러오는 중이고, 불러오면 칸을 담는다', async () => {
    const store = createWidgetStore()
    expect(store.getState()).toMatchObject({ loadState: 'loading', widgets: [] })

    await store.getState().load()

    expect(store.getState()).toMatchObject({ loadState: 'ready', loadError: null, widgets })
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(403, 'CODE', '이 메뉴를 볼 권한이 없습니다'), '이 메뉴를 볼 권한이 없습니다'],
    ['기본 안내', new Error('실패'), '대시보드를 불러오지 못했습니다'],
  ])('불러오지 못하면 %s를 남기고, 다시 시도할 수 있다', async (_name, error, message) => {
    vi.mocked(getWidgets).mockRejectedValueOnce(error)
    const store = createWidgetStore()

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'error', loadError: message, widgets: [] })

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', loadError: null, widgets })
  })

  it('늦게 온 이전 응답은 버린다', async () => {
    const slow = deferred<Widget[]>()
    vi.mocked(getWidgets).mockReturnValueOnce(slow.promise)
    const store = createWidgetStore()

    const first = store.getState().load()
    await store.getState().load()
    slow.resolve([])
    await first

    expect(store.getState().widgets).toEqual(widgets)
  })
})

/** 처음 불러오기를 마친 화면. */
async function opened() {
  const store = createWidgetStore()
  await store.getState().load()
  return store
}

describe('widgetStore 추가, 수정, 삭제', () => {
  const second: Widget = { widget_id: 2, title: '퇴사율', updated_at: '2026-12-30T11:00:00+09:00', ...noMetric }

  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getWidgets).mockResolvedValue([...widgets, second])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('추가에 성공하면 맨 뒤에 바로 보인다', async () => {
    const added: Widget = { widget_id: 3, title: '새 칸', updated_at: second.updated_at, ...noMetric }
    vi.mocked(createWidget).mockResolvedValue(added)
    const store = await opened()

    await store.getState().add('새 칸', 'hires')

    expect(createWidget).toHaveBeenCalledExactlyOnceWith('새 칸', 'hires')
    expect(store.getState().widgets).toEqual([...widgets, second, added])
  })

  it('수정에 성공하면 그 칸만 같은 자리에서 바뀐다', async () => {
    const updated: Widget = {
      ...widgets[0],
      title: '인원',
      updated_at: second.updated_at,
      metric_id: 'hires',
      metric: {
        name: '입사',
        unit: '명',
        display: 'BY_CATEGORY',
        base_month: '2026-11',
        is_sample: true,
        total: 5,
        rows: [{ category: '에이비티아시아', value: 3 }],
      },
    }
    vi.mocked(updateWidget).mockResolvedValue(updated)
    const store = await opened()

    await store.getState().update(widgets[0], '인원', 'hires')

    expect(updateWidget).toHaveBeenCalledExactlyOnceWith(widgets[0], '인원', 'hires')
    expect(store.getState().widgets).toEqual([updated, second])
  })

  it('추가나 수정에 실패하면 목록을 그대로 두고 에러를 던진다', async () => {
    const error = new ApiError(400, 'CODE', '칸이 없습니다')
    vi.mocked(createWidget).mockRejectedValue(error)
    vi.mocked(updateWidget).mockRejectedValue(error)
    const store = await opened()

    await expect(store.getState().add('새 칸', null)).rejects.toBe(error)
    await expect(store.getState().update(second, '인원', null)).rejects.toBe(error)

    expect(store.getState().widgets).toEqual([...widgets, second])
  })

  it('삭제는 확인한 뒤에만 보내고, 취소하면 보내지 않는다', async () => {
    const store = await opened()

    store.getState().askDelete(second)
    expect(store.getState().deleteTarget).toEqual(second)
    expect(deleteWidget).not.toHaveBeenCalled()
    store.getState().cancelDelete()
    await store.getState().confirmDelete()
    expect(deleteWidget).not.toHaveBeenCalled()

    store.getState().askDelete(second)
    await store.getState().confirmDelete()
    expect(deleteWidget).toHaveBeenCalledExactlyOnceWith(second)
    expect(store.getState()).toMatchObject({ widgets, deleteTarget: null, deleting: false, deleteError: null })
  })

  it('삭제를 보내는 동안에는 다른 추가·수정·삭제를 시작할 수 없다', async () => {
    const slow = deferred<void>()
    vi.mocked(deleteWidget).mockReturnValue(slow.promise)
    const store = await opened()
    store.getState().askDelete(second)
    const removing = store.getState().confirmDelete()

    store.getState().openForm('new')
    store.getState().openForm(widgets[0])
    store.getState().askDelete(widgets[0])
    await store.getState().confirmDelete()

    expect(store.getState()).toMatchObject({ deleting: true, formTarget: null, deleteTarget: null })
    expect(deleteWidget).toHaveBeenCalledTimes(1)
    slow.resolve()
    await removing
    expect(store.getState().deleting).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', '칸이 없습니다'), '칸이 없습니다'],
    ['기본 안내', new Error('실패'), '삭제하지 못했습니다. 다시 시도해 주세요'],
  ])('삭제에 실패하면 칸을 그대로 두고 %s를 남긴다', async (_name, error, message) => {
    vi.mocked(deleteWidget).mockRejectedValue(error)
    const store = await opened()
    store.getState().askDelete(second)

    await store.getState().confirmDelete()

    expect(store.getState()).toMatchObject({ widgets: [...widgets, second], deleting: false, deleteError: message })
    store.getState().askDelete(second)
    expect(store.getState().deleteError).toBeNull()
  })
})
