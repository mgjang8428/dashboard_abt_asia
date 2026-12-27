import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import SyncAction from '../../../../src/pages/admin/sync/components/SyncAction.tsx'
import SyncPage from '../../../../src/pages/admin/sync/SyncPage.tsx'
import SyncResetDialog from '../../../../src/pages/admin/sync/components/SyncResetZone/components/SyncResetDialog.tsx'
import SyncResetZone from '../../../../src/pages/admin/sync/components/SyncResetZone/SyncResetZone.tsx'
import {
  toFinishedView,
  toLogsView,
  toRunView,
  toStatusView,
  useSync,
} from '../../../../src/pages/admin/sync/hooks/useSync.ts'
import SyncLogTable from '../../../../src/pages/admin/sync/components/SyncLogTable.tsx'
import SyncRunTable from '../../../../src/pages/admin/sync/components/SyncRunTable.tsx'
import SyncStatusPanel from '../../../../src/pages/admin/sync/components/SyncStatusPanel.tsx'
import { syncRun, syncStatus, unreadableRaw } from '../../../model/admin/syncFixtures.ts'
import { isResetConfirmed } from '../../../../src/model/admin/syncList.ts'

// 화면 전체는 상태만 바꿔 그린다. 화면에 보여줄 값을 만드는 함수는 그대로 쓴다
vi.mock('../../../../src/pages/admin/sync/hooks/useSync.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSync: vi.fn(),
}))

const page = (state: Partial<ReturnType<typeof useSync>> = {}) => {
  vi.mocked(useSync).mockReturnValue({
    statusState: 'ready',
    status: toStatusView(syncStatus()),
    runsState: 'ready',
    runs: [toRunView(syncRun())],
    running: false,
    finished: null,
    startError: null,
    resetting: false,
    resetResult: null,
    resetError: null,
    selectedRun: null,
    logsState: 'ready',
    logsView: toLogsView([], null),
    levels: ['INFO', 'WARN', 'ERROR'],
    level: null,
    start: vi.fn(),
    reset: vi.fn(),
    retryStatus: vi.fn(),
    retryRuns: vi.fn(),
    selectRun: vi.fn(),
    retryLogs: vi.fn(),
    selectLevel: vi.fn(),
    ...state,
  })
  return <SyncPage />
}

/** 태그를 뺀, 화면에 보이는 글. */
const text = (element: ReactElement) =>
  renderToStaticMarkup(element)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

const action = (props: Partial<Parameters<typeof SyncAction>[0]>) => (
  <SyncAction running={false} resetting={false} finished={null} startError={null} onStart={() => {}} {...props} />
)

describe('직원 데이터 수동 동기화 화면', () => {
  it('마지막 실행이 실패해도 마지막 성공 시각을 따로 보여준다', () => {
    const shown = text(
      <SyncStatusPanel
        status={toStatusView(syncStatus({ last_run: syncRun({ result: 'FAILED', started_at: '2026-12-26T09:00:00+09:00' }) }))}
      />,
    )

    expect(shown).toContain('2026-12-25 10:01:05')
    expect(shown).toContain('2026-12-26 09:00:00 · 실패')
  })

  it('실행한 적이 없으면 안내하고, 성공한 적이 없으면 없음으로 보여준다', () => {
    expect(text(<SyncStatusPanel status={toStatusView(syncStatus({ last_run: null, last_success_at: null }))} />)).toContain(
      '아직 동기화한 적이 없습니다',
    )
    expect(
      text(<SyncStatusPanel status={toStatusView(syncStatus({ last_run: syncRun({ result: 'FAILED' }), last_success_at: null }))} />),
    ).toContain('마지막 성공 없음')
  })

  it('RAW를 읽지 못하면 이유를 보여주고 나머지는 그대로 보여준다', () => {
    const shown = text(<SyncStatusPanel status={toStatusView(syncStatus({ raw: unreadableRaw('탭이 없습니다'), pending: null }))} />)

    expect(shown).toContain('확인할 수 없음 탭이 없습니다')
    expect(shown).toContain('정제 시트 직원 수 10명')
    expect(shown).toContain('2026-12-25 10:01:05')
    expect(shown).not.toContain('전체:')
    expect(shown).not.toMatch(/두 시트의 내용이 다릅니다|동기화할 내용이 없습니다/)
  })

  it('RAW 직원 수 아래에 명부의 행 수와 다른 이유를 회색 글씨로 보여주고, 제외한 행이 없으면 보여주지 않는다', () => {
    const raw = { count: 113, row_count: 117, duplicate_count: 2, no_employee_no_count: 1, skipped_count: 1, message: null }
    const html = renderToStaticMarkup(<SyncStatusPanel status={toStatusView(syncStatus({ raw }))} />)

    expect(html).toContain(
      '113명<span class="block text-sm text-gray-500">전체: 117행</span>'
        + '<span class="block text-sm text-gray-500">중복 제외: 2건</span>'
        + '<span class="block text-sm text-gray-500">사번 없음: 1건</span>'
        + '<span class="block text-sm text-gray-500">건너뜀: 1건</span>',
    )
    expect(text(<SyncStatusPanel status={toStatusView(syncStatus())} />)).not.toContain('전체:')
  })

  it('바뀔 직원이 있으면 실행한 적이 없어도 노란 글씨로 알린다', () => {
    const status = syncStatus({
      pending: { inserted: 1, updated: 2, deleted: 0, restored: 0 },
      last_run: null,
      last_success_at: null,
    })

    expect(renderToStaticMarkup(<SyncStatusPanel status={toStatusView(status)} />)).toContain(
      '<p class="text-sm text-yellow-800">두 시트의 내용이 다릅니다. 동기화하면 추가 1명, 수정 2명이 반영됩니다</p>',
    )
  })

  it('바뀔 직원이 없으면 직원 수가 달라도 회색 글씨로 알리고, 임의 사용자와 삭제된 직원 수는 보여주지 않는다', () => {
    const element = <SyncStatusPanel status={toStatusView(syncStatus({ cleaned: { count: 8 } }))} />

    expect(renderToStaticMarkup(element)).toContain('<p class="text-sm text-gray-500">동기화할 내용이 없습니다</p>')
    expect(text(element)).not.toMatch(/두 시트의 내용이 다릅니다|임의 사용자|삭제된 직원/)
  })

  it('실행 중에는 버튼을 막고 진행 중임을 표시한다', () => {
    const html = renderToStaticMarkup(action({ running: true }))

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>동기화하는 중\.\.\.<\/button>/)
  })

  it('끝나면 결과와 건수를, 실패했으면 이유를 보여준다', () => {
    expect(text(action({ finished: toFinishedView(syncRun()) }))).toContain('추가 3, 수정 1, 삭제 0, 복구 0, 건너뜀 2, 중복 1')
    expect(text(action({ finished: toFinishedView(syncRun({ result: 'FAILED', message: '탭이 없습니다' })) }))).toContain(
      '동기화에 실패했습니다: 탭이 없습니다',
    )
  })

  it('실행 기록에 결과, 건수, 걸린 시간을 보여주고, 끝나지 않은 실행은 건수를 비운다', () => {
    const shown = text(
      <SyncRunTable
        runs={[
          syncRun(),
          syncRun({ run_id: 2, result: 'RUNNING', finished_at: '' }),
          syncRun({ run_id: 3, result: 'INTERRUPTED', finished_at: '' }),
        ].map(toRunView)}
        selectedRunId={null}
        onSelect={() => {}}
      />,
    )

    expect(shown).toContain('성공 3 1 0 0 2 1 1분 5초')
    expect(shown).toContain('진행 중 - - - - - - -')
    expect(shown).toContain('중단됨 - - - - - - -')
  })

  it('로그의 시각, 레벨, 사번, 내용을 보여주고, 없으면 안내한다', () => {
    const logs = [{ level: 'WARN' as const, key: '001', message: '건너뜀', created_at: '2026-12-25T10:00:01+09:00' }]

    expect(text(<SyncLogTable {...toLogsView(logs, null)} />)).toContain('10:00:01 WARN 001 건너뜀')
    expect(text(<SyncLogTable logs={[]} emptyMessage="로그가 없습니다" />)).toContain('로그가 없습니다')
  })

  it('실행 기록이 없으면 안내한다', () => {
    expect(text(page({ runs: [] }))).toContain('아직 실행한 기록이 없습니다')
  })

  it.each([
    ['현황', { statusState: 'error' as const, status: null }, '현황을 불러오지 못했습니다', '2026-12-25 10:00:00'],
    ['실행 기록', { runsState: 'error' as const, runs: [] }, '실행 기록을 불러오지 못했습니다', 'RAW 시트 직원 수'],
  ])('%s만 불러오지 못하면 안내와 다시 시도 버튼을 보여주고 나머지는 그대로다', (_name, state, message, rest) => {
    const shown = text(page(state))

    expect(shown).toContain(`${message} 다시 시도`)
    expect(shown).toContain(rest)
    expect(shown.match(/다시 시도/g)).toHaveLength(1)
  })

  it('고른 레벨의 버튼을 표시하고 그 레벨의 로그만 보여준다', () => {
    const logs = [
      { level: 'INFO' as const, key: '001', message: '추가함', created_at: '2026-12-25T10:00:01+09:00' },
      { level: 'WARN' as const, key: '002', message: '건너뜀 사유', created_at: '2026-12-25T10:00:02+09:00' },
    ]
    const element = page({ selectedRun: toRunView(syncRun()), level: 'WARN', logsView: toLogsView(logs, 'WARN') })

    expect(renderToStaticMarkup(element)).toMatch(/<button[^>]*aria-pressed="true"[^>]*>WARN/)
    expect(text(element)).toContain('건너뜀 사유')
    expect(text(element)).not.toContain('추가함')
    expect(toLogsView(logs, 'ERROR')).toEqual({ logs: [], emptyMessage: 'ERROR 로그가 없습니다' })
  })
})

const resetZone = (props: Partial<Parameters<typeof SyncResetZone>[0]> = {}) => (
  <SyncResetZone running={false} resetting={false} result={null} error={null} onReset={() => {}} {...props} />
)

describe('동기화 초기화', () => {
  it('작업 주의 그룹은 실행 기록과 로그보다 아래에 있다', () => {
    const shown = text(page({ selectedRun: toRunView(syncRun()) }))

    expect(shown.indexOf('작업 주의')).toBeGreaterThan(shown.indexOf('로그가 없습니다'))
    expect(shown).toContain('동기화 초기화')
  })

  it('동기화 중에는 초기화 버튼이, 초기화 중에는 동기화 버튼이 꺼진다', () => {
    expect(renderToStaticMarkup(resetZone())).not.toContain('disabled=""')
    expect(renderToStaticMarkup(resetZone({ running: true }))).toMatch(/<button[^>]*disabled=""[^>]*>동기화 초기화/)
    expect(renderToStaticMarkup(action({ resetting: true }))).toMatch(/<button[^>]*disabled=""[^>]*>지금 동기화/)
  })

  it('진행 중, 지운 수, 실패 이유를 화면 읽기 프로그램에 전달한다', () => {
    expect(renderToStaticMarkup(resetZone({ resetting: true }))).toMatch(/role="status"[^>]*><p[^>]*>초기화하는 중입니다/)
    expect(text(resetZone({ result: { employees: 12, accounts: 11, invitations: 3 } }))).toContain(
      '초기화했습니다. 지운 직원 12명, 계정 11개, 면접관 초대 3건',
    )
    expect(renderToStaticMarkup(resetZone({ error: '실패 이유' }))).toMatch(/role="alert"[^>]*>실패 이유/)
  })

  it('경고 창은 알릴 것 다섯 가지를 보여주고, 처음에는 입력이 비어 실행 버튼이 꺼져 있다', () => {
    const html = renderToStaticMarkup(<SyncResetDialog onConfirm={() => {}} onCancel={() => {}} />)

    expect(html.match(/<li>/g)).toHaveLength(5)
    expect(html).toContain('<span role="status">면접관 초대 건수를 확인하는 중입니다</span>')
    expect(html).toMatch(/<input[^>]*value=""/)
    expect(html).toMatch(/<button type="submit" disabled=""[^>]*>초기화 실행/)
  })

  it('초기화를 정확히 입력해야 실행할 수 있다', () => {
    expect(isResetConfirmed('초기화')).toBe(true)
    for (const input of ['', '초기', '초기화 ', ' 초기화', '초기화해', 'reset']) {
      expect(isResetConfirmed(input)).toBe(false)
    }
  })
})
