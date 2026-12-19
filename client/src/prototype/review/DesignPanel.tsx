import { useEffect, useRef, useState } from 'react'
import { getElementLabel, getSelector } from './elementInfo.ts'
import {
  createDesignNote,
  deleteDesignNote,
  designKinds,
  listDesignNotes,
  updateDesignNote,
  type DesignKind,
  type DesignNote,
} from './designApi.ts'
import { isGas } from './env.ts'
import { usePanelStore } from './panelStore.ts'
import { useScreenName } from './useScreenName.ts'
import { useElementPicker } from './useElementPicker.tsx'
import Markdown from './Markdown.tsx'
import { DeleteButton, ListHeader, PillSelect, SidePanel, TargetField } from './components.tsx'

const smallButton = 'shrink-0 border border-gray-300 bg-white px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-50'

/**
 * 화면 설계 패널. 만든 화면의 요소마다 요청 주신 내용, 반영한 부분, 확인 부탁드릴 점을 적어 둔다. 오른쪽 '설계' 손잡이를 누르면 열린다.
 * 평소에는 목록만 보이고, '편집'을 누르면 새로 적는 칸과 항목별 수정·삭제 버튼이 나타난다.
 * 목록은 종류별로 나눠 요청 주신 내용 → 반영한 부분 → 확인 부탁드릴 점 순으로 보여준다.
 * GAS 웹앱에서는 구글 시트('설계' 탭)에 저장하고, 로컬 개발 서버에서는 메모리에만 저장한다.
 */
function DesignPanel() {
  const close = usePanelStore((state) => state.close)
  const screen = useScreenName()
  const panelRef = useRef<HTMLElement>(null)
  const { picking, setPicking, target, setTarget, flash, highlights } = useElementPicker(panelRef, '설계 대상')

  const [editMode, setEditMode] = useState(false)
  const [kind, setKind] = useState<DesignKind>('요청 주신 내용')
  const [content, setContent] = useState('')
  const [notes, setNotes] = useState<DesignNote[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** 수정 중인 항목과 고친 값. */
  const [editing, setEditing] = useState<{ id: string; kind: DesignKind; content: string } | null>(null)

  const screenNotes = notes.filter((note) => note.screen === screen)

  const reload = () => {
    setLoading(true)
    setError(null)
    listDesignNotes()
      .then(setNotes)
      .catch((e: unknown) => setError(`불러오지 못했습니다. ${String(e)}`))
      .finally(() => setLoading(false))
  }

  // 패널이 열릴 때 한 번 불러온다.
  useEffect(() => {
    listDesignNotes()
      .then(setNotes)
      .catch((e: unknown) => setError(`불러오지 못했습니다. ${String(e)}`))
      .finally(() => setLoading(false))
  }, [])

  /** 편집 상태를 켜고 끈다. 끌 때는 적던 내용과 선택을 비운다. */
  const toggleEditMode = () => {
    if (editMode) {
      setPicking(false)
      setTarget(null)
      setContent('')
      setEditing(null)
    }
    setEditMode(!editMode)
  }

  const save = async () => {
    if (!target || !content.trim()) return
    setSaving(true)
    setError(null)
    try {
      const saved = await createDesignNote({
        kind,
        screen,
        element: getElementLabel(target),
        selector: getSelector(target),
        content: content.trim(),
      })
      setNotes((list) => [...list, saved])
      setTarget(null)
      setContent('')
    } catch (e) {
      setError(`저장하지 못했습니다. ${String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  const saveEdit = async () => {
    if (!editing || !editing.content.trim()) return
    setError(null)
    try {
      await updateDesignNote(editing.id, editing.kind, editing.content.trim())
      setNotes((list) =>
        list.map((note) => (note.id === editing.id ? { ...note, kind: editing.kind, content: editing.content.trim() } : note)),
      )
      setEditing(null)
    } catch (e) {
      setError(`수정하지 못했습니다. ${String(e)}`)
    }
  }

  const remove = async (note: DesignNote) => {
    if (!window.confirm('이 항목을 삭제하시겠습니까?')) return
    setError(null)
    try {
      await deleteDesignNote(note.id)
      setNotes((list) => list.filter((item) => item.id !== note.id))
    } catch (e) {
      setError(`삭제하지 못했습니다. ${String(e)}`)
    }
  }

  const showElement = (note: DesignNote) => setError(flash(note.selector) ? null : '이 요소를 지금 화면에서 찾지 못했습니다.')

  return (
    <>
      {highlights}
      <SidePanel
        panelRef={panelRef}
        title="설계"
        onClose={close}
        actions={
          <button
            type="button"
            onClick={toggleEditMode}
            aria-pressed={editMode}
            className={editMode ? 'px-3 py-1 text-xs' : `${smallButton} px-3 py-1`}
          >
            {editMode ? '완료' : '편집'}
          </button>
        }
      >
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4">
          <p className="text-xs text-gray-500">
            화면 <span className="font-medium text-gray-900">{screen}</span>
          </p>
          {/* 새로 적는 칸은 편집 상태에서만 보인다. */}
          {editMode && (
            <>
              <TargetField target={target} picking={picking} onPick={setPicking} pickingText="설명할 요소를 누르세요 (ESC 취소)" />
              <PillSelect label="종류" options={designKinds} value={kind} onChange={setKind} />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={target ? `${kind}을 적어 주세요 (마크다운 사용 가능)` : '먼저 요소를 선택하세요'}
                disabled={!target}
                rows={4}
                className="resize-none text-sm"
              />
              <button type="button" onClick={save} disabled={!target || !content.trim() || saving}>
                {saving ? '저장 중…' : '저장'}
              </button>
            </>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
          {editMode && !isGas() && <small>로컬 개발 환경이라 시트 대신 임시로 저장합니다. 새로고침하면 사라집니다.</small>}
        </div>

        <ListHeader title={`이 화면의 설계 ${screenNotes.length}건`} loading={loading} onReload={reload} />
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {screenNotes.length === 0 && !loading && (
            <p className="py-6 text-center text-sm text-gray-400">아직 설계 설명이 없습니다.</p>
          )}
          {/* 종류별로 나눠 designKinds 순서대로 보여준다. */}
          {designKinds.map((groupKind) => {
            const group = screenNotes.filter((note) => note.kind === groupKind)
            if (group.length === 0) return null
            return (
              // '확인 부탁드릴 점'은 노란 바탕으로 강조한다.
              <section
                key={groupKind}
                className={groupKind === '확인 부탁드릴 점' ? '-mx-2 mt-2 rounded-xs bg-yellow-100 px-2 pt-2' : 'pt-2'}
              >
                <h6
                  className={`border-b pb-1 text-xs font-semibold ${
                    groupKind === '확인 부탁드릴 점' ? 'border-yellow-300 text-yellow-800' : 'border-gray-200 text-gray-500'
                  }`}
                >
                  {groupKind} {group.length}
                </h6>
                <ul>
                  {group.map((note) =>
                    editing?.id === note.id ? (
                      <li key={note.id} className="flex flex-col gap-2 border-b border-gray-100 py-2.5">
                        <span className="truncate text-xs font-medium text-[#9E1F24]">{note.element}</span>
                        <PillSelect
                          label="종류"
                          options={designKinds}
                          value={editing.kind}
                          onChange={(value) => setEditing({ ...editing, kind: value })}
                        />
                        <textarea
                          value={editing.content}
                          onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                          rows={4}
                          className="resize-none text-sm"
                        />
                        <span className="flex justify-end gap-2">
                          <button type="button" onClick={() => setEditing(null)} className={smallButton}>
                            취소
                          </button>
                          <button type="button" onClick={saveEdit} disabled={!editing.content.trim()} className="px-2 py-0.5 text-xs">
                            저장
                          </button>
                        </span>
                      </li>
                    ) : (
                      <li key={note.id} className="flex items-start gap-1 border-b border-gray-100 last:border-b-0">
                        {/* 누르면 그 요소를 화면에서 강조한다. 안에 마크다운(문단, 목록, 링크)이 들어가 button 대신 div로 만든다. */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => showElement(note)}
                          onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  showElement(note)
                }}
                          className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 py-2.5 text-left hover:bg-gray-50"
                        >
                          <span className="truncate text-xs font-medium text-[#9E1F24]" title={note.selector}>
                            {note.element}
                          </span>
                          <Markdown>{note.content}</Markdown>
                          <span className="text-xs text-gray-400">{note.createdAt}</span>
                        </div>
                        {/* 수정·삭제는 편집 상태에서만 보인다. */}
                        {editMode && (
                          <span className="mt-2 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditing({ id: note.id, kind: note.kind as DesignKind, content: note.content })}
                              className={smallButton}
                            >
                              수정
                            </button>
                            <DeleteButton label="설계 항목 삭제" onClick={() => remove(note)} />
                          </span>
                        )}
                      </li>
                    ),
                  )}
                </ul>
              </section>
            )
          })}
        </div>
      </SidePanel>
    </>
  )
}

export default DesignPanel
