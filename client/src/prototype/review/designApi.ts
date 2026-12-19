import { api } from '../../api/api.ts'
import { isGas, nowText } from './env.ts'

/** 설계 항목 종류. 목록도 이 순서(요청 주신 내용 → 반영한 부분 → 확인 부탁드릴 점)로 나눠 보여준다. */
export const designKinds = ['요청 주신 내용', '반영한 부분', '확인 부탁드릴 점'] as const
export type DesignKind = (typeof designKinds)[number]

/** 시트에 저장된 설계 항목 한 건. 서버(server/src/services/designService.ts)와 모양을 맞춘다. */
export interface DesignNote {
  id: string
  createdAt: string
  /** 종류: designKinds 중 하나 */
  kind: string
  screen: string
  element: string
  selector: string
  content: string
}

export type NewDesignNote = Pick<DesignNote, 'kind' | 'screen' | 'element' | 'selector' | 'content'>

/** 로컬 개발 서버용 임시 저장소. 새로고침하면 사라진다. */
let localNotes: DesignNote[] = []

export async function listDesignNotes(): Promise<DesignNote[]> {
  if (!isGas()) return [...localNotes]
  return (await api.get<DesignNote[]>('/design')).data
}

export async function createDesignNote(input: NewDesignNote): Promise<DesignNote> {
  if (!isGas()) {
    const note: DesignNote = { ...input, id: crypto.randomUUID(), createdAt: nowText() }
    localNotes.push(note)
    return note
  }
  return (await api.post<DesignNote>('/design', input)).data
}

export async function updateDesignNote(id: string, kind: DesignKind, content: string): Promise<void> {
  if (!isGas()) {
    localNotes = localNotes.map((note) => (note.id === id ? { ...note, kind, content } : note))
    return
  }
  await api.put('/design', { id, kind, content })
}

export async function deleteDesignNote(id: string): Promise<void> {
  if (!isGas()) {
    localNotes = localNotes.filter((note) => note.id !== id)
    return
  }
  await api.delete('/design', { id })
}
