import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createWidget, deleteWidget, getWidgets, updateWidget } from '../../../src/model/dashboard/widgetApi.ts'
import { callServer } from '../../../src/api/callServer.ts'

vi.mock('../../../src/api/callServer.ts')

const widgets = [{ widget_id: 1, title: '월별 인원', updated_at: '2026-12-30T10:00:00+09:00', metric_id: null, metric: null }]

describe('widgetApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { widgets } })
  })

  it('칸 목록을 받는다', async () => {
    await expect(getWidgets()).resolves.toEqual(widgets)
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/dashboard/widgets' }))
  })

  it.each(['hires', null])('제목과 지표(%s)를 보내 추가하고, 추가한 칸을 받는다', async (metricId) => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: widgets[0] })

    await expect(createWidget('월별 인원', metricId)).resolves.toEqual(widgets[0])
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/admin/dashboard/widgets',
        data: { title: '월별 인원', metric_id: metricId },
      }),
    )
  })

  it.each(['hires', null])('번호, 받은 수정시각, 새 제목, 지표(%s)를 보내 수정한다', async (metricId) => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: widgets[0] })

    await expect(updateWidget(widgets[0], '퇴사율', metricId)).resolves.toEqual(widgets[0])
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PUT',
        url: '/admin/dashboard/widgets',
        data: { widget_id: 1, updated_at: widgets[0].updated_at, title: '퇴사율', metric_id: metricId },
      }),
    )
  })

  it('삭제는 문자열 params로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: null })

    await deleteWidget(widgets[0])

    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'DELETE',
        url: '/admin/dashboard/widgets',
        params: { widget_id: '1', updated_at: widgets[0].updated_at },
      }),
    )
  })
})
