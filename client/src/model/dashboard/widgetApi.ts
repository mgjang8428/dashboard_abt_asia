import { api } from '../../api/api.ts'

/** 대시보드의 칸 하나. */
export interface Widget {
  widget_id: number
  title: string
  updated_at: string
}

/** 추가한 순서대로 받는다. */
export async function getWidgets(): Promise<Widget[]> {
  return (await api.get<{ widgets: Widget[] }>('/dashboard/widgets')).data.widgets
}

export async function createWidget(title: string): Promise<Widget> {
  return (await api.post<Widget>('/admin/dashboard/widgets', { title })).data
}

/** 화면이 받은 updated_at을 함께 보낸다. 그 사이에 다른 사람이 바꿨으면 거부된다. */
export async function updateWidget({ widget_id, updated_at }: Widget, title: string): Promise<Widget> {
  return (await api.put<Widget>('/admin/dashboard/widgets', { widget_id, updated_at, title })).data
}

export async function deleteWidget({ widget_id, updated_at }: Widget): Promise<void> {
  await api.delete<null>('/admin/dashboard/widgets', { widget_id: String(widget_id), updated_at })
}
