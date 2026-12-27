import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { LOG_LEVELS, type LogLevel } from '../../../../model/admin/logApi.ts'
import { deleteAllMessage, sumCounts } from '../../../../model/admin/logList.ts'
import { createLogViewStore } from '../../../../store/admin/logViewStore.ts'
import type { Confirmation } from '../../hooks/confirmation.ts'

/** 시스템 로그 화면의 상태와 동작. */
export function useSystemLog() {
  const [store] = useState(createLogViewStore)
  const dates = useStore(store, (s) => s.dates)
  const datesState = useStore(store, (s) => s.datesState)
  const date = useStore(store, (s) => s.date)
  const level = useStore(store, (s) => s.level)
  const logsState = useStore(store, (s) => s.logsState)
  const page = useStore(store, (s) => s.page)
  const counts = useStore(store, (s) => s.counts)
  const loadingMore = useStore(store, (s) => s.loadingMore)
  const moreError = useStore(store, (s) => s.moreError)
  const deleting = useStore(store, (s) => s.deleting)
  const deleteError = useStore(store, (s) => s.deleteError)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  useEffect(() => {
    void store.getState().load()
  }, [store])

  const total = counts ? sumCounts(counts) : null

  /** 삭제는 한 번 더 확인한다. */
  function remove() {
    if (date === null || total === null) return
    setConfirmation({
      title: '로그 삭제',
      message: `${date}의 로그 ${total}건을 삭제할까요? 레벨을 골라 보고 있어도 이 날짜의 로그를 모두 지웁니다. 되돌릴 수 없습니다`,
      confirmLabel: '삭제하기',
      run: () => void store.getState().remove(date),
    })
  }

  /** 전체 삭제는 경고 창으로 확인한다. */
  function removeAll() {
    if (dates.length === 0) return
    setConfirmation({
      title: '전체 로그 삭제',
      message: deleteAllMessage(dates),
      confirmLabel: '전체 삭제하기',
      danger: true,
      run: () => void store.getState().removeAll(),
    })
  }

  function confirm() {
    confirmation?.run()
    setConfirmation(null)
  }

  return {
    dates,
    datesState,
    date,
    level,
    levels: LOG_LEVELS,
    logsState,
    page,
    counts,
    total,
    loadingMore,
    moreError,
    deleting,
    deleteError,
    refresh: () => void store.getState().load(),
    retryLogs: () => void store.getState().loadLogs(),
    loadMore: () => void store.getState().loadMore(),
    selectDate: (value: string) => void store.getState().selectDate(value),
    selectLevel: (value: LogLevel | null) => void store.getState().selectLevel(value),
    remove,
    removeAll,
    confirmation,
    confirm,
    cancelConfirm: () => setConfirmation(null),
  }
}
