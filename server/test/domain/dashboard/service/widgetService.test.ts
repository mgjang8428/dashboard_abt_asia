import { describe, expect, it, vi } from 'vitest'
import { ForbiddenError } from '../../../../src/common/errors.ts'
import { beforeNextLock, createAccount, createTestContainer, takeLogs, watchLock, writeStatus } from '../../../support/fakes.ts'

/** 관리자 한 명을 두고, 그 관리자로 칸을 추가, 수정, 삭제하는 함수를 만든다. */
function setUp() {
    const { cradle } = createTestContainer()
    const { account_id } = createAccount(cradle, 'admin@example.com', 1)
    takeLogs(cradle)

    const service = cradle.widgetService
    const records = () => cradle.widgetSheet.read().rows.map(({ record }) => record)
    const create = (title = '월별 인원', requester_id = account_id, metric_id: string | null = null) =>
        service.create({ title, metric_id, requester_id })
    const update = (
        widget: { widget_id: number, updated_at: string }, title: string, requester_id = account_id,
        metric_id: string | null = null,
    ) => service.update({ widget_id: widget.widget_id, updated_at: widget.updated_at, title, metric_id, requester_id })
    const remove = (widget: { widget_id: number, updated_at: string }, requester_id = account_id) =>
        service.delete({ widget_id: widget.widget_id, updated_at: widget.updated_at, requester_id })

    /** 시트에 칸 한 행을 바로 넣는다. */
    const insertRow = (id: string, title: string) => cradle.widgetSheet.append({
        칸_id: id, 제목: title, 등록시각: 'at', 수정시각: 'at', 삭제시각: '', 지표: '',
    })

    return { cradle, adminId: account_id, service, records, create, update, remove, insertRow }
}

describe('widgetService.create', () => {
    it('번호가 붙은 칸을 돌려주고 한 행을 저장한다', () => {
        const { cradle, records, create } = setUp()

        const widget = create('  월별 인원 ')

        expect(widget).toEqual(
            { widget_id: 1, title: '월별 인원', updated_at: widget.updated_at, metric_id: null, metric: null })
        expect(records()).toEqual([
            { 칸_id: '1', 제목: '월별 인원', 등록시각: widget.updated_at, 수정시각: widget.updated_at, 삭제시각: '', 지표: '' },
        ])
        expect(takeLogs(cradle)).toEqual([['INFO', '대시보드 칸 추가: 칸 1번']])
    })

    it('같은 제목의 칸을 여러 개 만들 수 있다', () => {
        const { records, create } = setUp()

        create()
        create()

        expect(records().map((record) => record.칸_id)).toEqual(['1', '2'])
    })

    it('규칙에 어긋난 제목이면 저장하지 않는다', () => {
        const { cradle, records, create } = setUp()

        expect(() => create('  ')).toThrow('제목은 필수입니다')
        expect(records()).toEqual([])
        expect(takeLogs(cradle)).toEqual([])
    })

    it('번호가 잘못된 행이 있으면 고칠 위치를 알려주고 추가하지 않는다', () => {
        const { records, create, insertRow } = setUp()
        insertRow('가', '월별 인원')

        expect(() => create()).toThrow(
            "'대시보드_칸' 탭에 잘못된 값이 있어 저장할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: 2행의 칸_id")
        expect(records()).toHaveLength(1)
    })
})

describe('widgetService.findAll', () => {
    it('칸이 없으면 빈 목록이다', () => {
        expect(setUp().service.findAll()).toEqual([])
    })

    it('추가한 순서대로 돌려주고 삭제한 칸은 뺀다', () => {
        const { service, create, remove } = setUp()
        create('첫째')
        const second = create('둘째')
        create('셋째')

        remove(second)

        expect(service.findAll().map((widget) => widget.title)).toEqual(['첫째', '셋째'])
    })

    it('번호가 잘못된 행은 건너뛰고 WARN을 남긴다. 다른 칸은 수정, 삭제할 수 있다', () => {
        const { cradle, service, create, update, remove, insertRow } = setUp()
        const widget = create('첫째')
        insertRow('', '번호 없는 칸')
        takeLogs(cradle)

        expect(service.findAll()).toEqual([widget])
        expect(takeLogs(cradle)).toEqual([['WARN', "'대시보드_칸' 탭 3행을 건너뜁니다: 칸_id 값이 숫자가 아닙니다"]])
        const renamed = update(widget, '바꿈')
        remove(renamed)
        expect(service.findAll()).toEqual([])
    })
})

describe('widgetService.update', () => {
    it('같은 행의 제목과 수정시각만 바꾸고 순서는 그대로다', () => {
        const { cradle, records, create, update } = setUp()
        const first = create('첫째')
        create('둘째')
        const [before, other] = records()
        takeLogs(cradle)

        const renamed = update(first, ' 바꿈 ')

        expect(renamed).toEqual(
            { widget_id: 1, title: '바꿈', updated_at: renamed.updated_at, metric_id: null, metric: null })
        expect(renamed.updated_at).not.toBe(first.updated_at)
        expect(records()).toEqual([{ ...before, 제목: '바꿈', 수정시각: renamed.updated_at }, other])
        expect(takeLogs(cradle)).toEqual([['INFO', '대시보드 칸 수정: 칸 1번']])
    })

    it('공백만 다른 제목이면 시트와 로그가 그대로다', () => {
        const { cradle, records, create, update } = setUp()
        const widget = create()
        const before = records()
        const updateRow = vi.spyOn(cradle.widgetSheet, 'updateRow')
        takeLogs(cradle)

        expect(update(widget, '  월별 인원 ')).toEqual(widget)
        expect(updateRow).not.toHaveBeenCalled()
        expect(records()).toEqual(before)
        expect(takeLogs(cradle)).toEqual([])
    })

    it('규칙에 어긋난 제목이면 시트가 그대로다', () => {
        const { records, create, update } = setUp()
        const widget = create()
        const before = records()

        expect(() => update(widget, '가'.repeat(51))).toThrow('제목은 50자까지 적을 수 있습니다')
        expect(records()).toEqual(before)
    })
})

describe('widgetService의 지표', () => {
    it('고른 지표를 저장하고, 추가와 조회에 같은 숫자를 붙인다', () => {
        const { cradle, adminId, service, records, create } = setUp()

        const widget = create('입사', adminId, 'hires')

        expect(records()[0].지표).toBe('hires')
        expect(widget.metric_id).toBe('hires')
        expect(widget.metric).toEqual(cradle.metricService.findData('hires'))
        expect(service.findAll()).toEqual([widget])
    })

    it('두 칸에 같은 지표를 저장할 수 있다', () => {
        const { adminId, records, create } = setUp()

        create('첫째', adminId, 'hires')
        create('둘째', adminId, 'hires')

        expect(records().map((record) => record.지표)).toEqual(['hires', 'hires'])
    })

    it('지표만 바꿔도 지표와 수정시각을 쓰고, 고르지 않음으로 되돌릴 수 있다', () => {
        const { cradle, adminId, records, create, update } = setUp()
        const widget = create()
        const [before] = records()
        takeLogs(cradle)

        const chosen = update(widget, widget.title, adminId, 'leavers')

        expect(records()).toEqual([{ ...before, 지표: 'leavers', 수정시각: chosen.updated_at }])
        expect(chosen.updated_at).not.toBe(widget.updated_at)
        const cleared = update(chosen, chosen.title, adminId, null)
        expect(records()).toEqual([{ ...before, 수정시각: cleared.updated_at }])
        expect(cleared).toMatchObject({ metric_id: null, metric: null })
        expect(takeLogs(cradle)).toEqual([['INFO', '대시보드 칸 수정: 칸 1번'], ['INFO', '대시보드 칸 수정: 칸 1번']])
    })

    it('제목과 지표가 모두 같으면 시트와 로그가 그대로다', () => {
        const { cradle, adminId, records, create, update } = setUp()
        const widget = create('입사', adminId, 'hires')
        const before = records()
        const updateRow = vi.spyOn(cradle.widgetSheet, 'updateRow')
        takeLogs(cradle)

        expect(update(widget, ' 입사 ', adminId, 'hires')).toEqual(widget)
        expect(updateRow).not.toHaveBeenCalled()
        expect(records()).toEqual(before)
        expect(takeLogs(cradle)).toEqual([])
    })

    it.each(['', 'labor_cost'])('목록에 없는 지표 %j는 추가하거나 바꿀 수 없다', (metricId) => {
        const { adminId, records, create, update } = setUp()
        const widget = create()
        const before = records()

        expect(() => create('새 칸', adminId, metricId)).toThrow('없는 지표입니다. 다시 골라 주세요')
        expect(() => update(widget, '바꿈', adminId, metricId)).toThrow('없는 지표입니다. 다시 골라 주세요')
        expect(records()).toEqual(before)
    })

    it('목록에서 뺀 지표는 그 칸에만 그대로 둘 수 있다', () => {
        const { cradle, adminId, service, records, create, update } = setUp()
        create('옛 지표')
        const other = create('다른 칸', adminId, 'hires')
        cradle.widgetSheet.update('칸_id', { 칸_id: '1', 지표: 'removed' })

        const [old] = service.findAll()

        expect(old).toMatchObject({ metric_id: 'removed', metric: null })
        expect(() => update(other, other.title, adminId, 'removed')).toThrow('없는 지표입니다. 다시 골라 주세요')
        expect(update(old, '바꿈', adminId, 'removed')).toMatchObject({ metric_id: 'removed', metric: null })
        expect(records().map((record) => record.지표)).toEqual(['removed', 'hires'])
    })
})

describe('widgetService.delete', () => {
    it('행은 남기고 삭제시각만 적으며, 삭제한 번호를 다시 쓰지 않는다', () => {
        const { cradle, service, records, create, remove } = setUp()
        const widget = create()
        const [before] = records()
        takeLogs(cradle)

        remove(widget)

        const [after] = records()
        expect(after).toEqual({ ...before, 삭제시각: after.삭제시각 })
        expect(after.삭제시각).not.toBe('')
        expect(service.findAll()).toEqual([])
        expect(takeLogs(cradle)).toEqual([['INFO', '대시보드 칸 삭제: 칸 1번']])
        expect(create().widget_id).toBe(2)
    })
})

describe('widgetService 수정과 삭제의 거부', () => {
    it('없는 칸과 삭제된 칸은 "칸이 없습니다"이고 시트가 그대로다', () => {
        const { records, create, update, remove } = setUp()
        const widget = create()
        remove(widget)
        const before = records()

        for (const target of [widget, { widget_id: 99, updated_at: widget.updated_at }]) {
            expect(() => update(target, '바꿈')).toThrow('칸이 없습니다')
            expect(() => remove(target)).toThrow('칸이 없습니다')
        }
        expect(records()).toEqual(before)
    })

    it('먼저 바뀐 칸은 수정, 삭제할 수 없다', () => {
        const { records, create, update, remove } = setUp()
        const widget = create()
        update(widget, '먼저 바꿈')
        const before = records()

        expect(() => update(widget, '나중에 바꿈')).toThrow('다른 사람이 먼저 바꿨습니다. 새로고침해 주세요')
        expect(() => remove(widget)).toThrow('다른 사람이 먼저 바꿨습니다. 새로고침해 주세요')
        expect(records()).toEqual(before)
    })
})

describe('widgetService 권한과 잠금', () => {
    it('관리자가 아니면 추가, 수정, 삭제할 수 없다', () => {
        const { cradle, records, create, update, remove } = setUp()
        const widget = create()
        const before = records()

        for (const roleId of [2, 3]) {
            const { account_id } = createAccount(cradle, `user${roleId}@example.com`, roleId)
            expect(() => create('새 칸', account_id)).toThrow(ForbiddenError)
            expect(() => update(widget, '바꿈', account_id)).toThrow(ForbiddenError)
            expect(() => remove(widget, account_id)).toThrow(ForbiddenError)
        }
        expect(records()).toEqual(before)
    })

    it('잠금을 기다리는 동안 권한을 잃거나 차단되면 저장하지 않는다', () => {
        const { cradle, adminId, records, create, update, remove } = setUp()
        const widget = create()
        const before = records()
        const loseRole = () => cradle.accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' })

        for (const action of [() => create(), () => update(widget, '바꿈'), () => remove(widget)]) {
            beforeNextLock(cradle.lock, loseRole)
            expect(action).toThrow('관리자만 사용할 수 있습니다')
            cradle.accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '1' })
        }
        beforeNextLock(cradle.lock, () => writeStatus(cradle, adminId, '차단'))
        expect(() => create()).toThrow(ForbiddenError)
        expect(records()).toEqual(before)
    })

    it('추가, 수정, 삭제의 시트 접근은 잠금 안에서 한다', () => {
        const { cradle, create, update, remove } = setUp()
        const calls = watchLock(cradle.widgetSheet, cradle.lock)

        remove(update(create(), '바꿈'))

        expect(calls.length).toBeGreaterThan(0)
        expect(calls.every((call) => call.locked)).toBe(true)
    })
})
