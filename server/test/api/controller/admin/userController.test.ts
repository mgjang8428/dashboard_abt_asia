import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserListResponse, UserResponse } from '../../../../src/api/dto/admin/userDto.ts'
import type { ApiResponse } from '../../../../src/api/types.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import { SystemSetting } from '../../../../src/domain/setting/entity/systemSetting.ts'
import { serverApi } from '../../../../src/main.ts'
import { insertDeletedRole, beforeNextLock, registerFakes, watchLock, type FakeLock } from '../../../support/fakes.ts'

describe('userController', () => {
    let cradle: Cradle
    let adminId: number
    let token: string

    beforeEach(() => {
        cradle = registerFakes(container).cradle
        adminId = createUser('관리자', { roleId: 1 })
        token = login(adminId)
    })

    function createUser(name: string, { employeeNo = '', roleId = 3 } = {}): number {
        const { employee_id } = cradle.employeeService.create({
            employee_no: employeeNo, name, corporation: '법인', team: '팀', part: '파트', joined_on: '2026-01-02',
            english_nickname: '닉네임', position: '직책', job: '직무', category: '구분',
        })
        return cradle.accountService.create({ employee_id, email: `${name}@example.com`, role_id: roleId }).account_id
    }

    const login = (accountId: number): string => cradle.sessionService.create(accountId).accessToken
    const put = (url: string, data: unknown): ApiResponse => serverApi({ method: 'PUT', url, data, token })
    const getList = () => serverApi({ method: 'GET', url: '/admin/users', token }).data as UserListResponse
    const find = (accountId: number): UserResponse => getList().users.find((user) => user.account_id === accountId)!
    const updatedAt = (accountId: number) => cradle.accountService.findById(accountId)!.updated_at
    const sheets = () => [cradle.accountSheet.read(), cradle.employeeSheet.read()]

    const lockCount = () => (cradle.lock as FakeLock).count
    /** 로그를 저장할 때 거는 잠금이 잠금 횟수에 섞이지 않게 한다. */
    const turnOffInfoLog = () => cradle.settingRepository.update(new SystemSetting({ log_debug: false, log_info: false }))
    const watchedSheets = () => [watchLock(cradle.accountSheet, cradle.lock), watchLock(cradle.employeeSheet, cradle.lock)]

    describe('GET /admin/users', () => {
        it('직원과 임의 사용자를 구분하고 화면에 필요한 값만 돌려준다', () => {
            const accountId = createUser('프레드', { employeeNo: '05001' })
            const { created_at } = cradle.accountService.saveSub(accountId, 'google-sub-1')

            insertDeletedRole(cradle)
            const { users, roles } = getList()

            // sub 등 다른 값이 섞이면 실패한다
            expect(users[1]).toEqual({
                account_id: accountId, type: 'EMPLOYEE', employee_no: '05001', name: '프레드', corporation: '법인', team: '팀',
                part: '파트', email: '프레드@example.com', role_id: 3, status: 'ACTIVE', has_logged_in: true, is_me: false, created_at,
                sync_warning: '',
            })
            expect(users[0]).toMatchObject({ account_id: adminId, type: 'CUSTOM', employee_no: '', has_logged_in: false, is_me: true })
            expect(roles).toEqual([
                { role_id: 1, name: '관리자' }, { role_id: 2, name: 'C레벨' }, { role_id: 3, name: '일반' },
            ])
        })

        it('차단된 사용자는 나오고, 계정이나 직원이 삭제된 사용자는 나오지 않는다', () => {
            const blocked = createUser('차단')
            const accountDeleted = createUser('계정삭제')
            const employeeDeleted = createUser('직원삭제', { employeeNo: '1' })
            put('/admin/users/status', { account_id: blocked, status: 'BLOCKED' })
            cradle.accountService.softDelete(accountDeleted)
            cradle.employeeService.softDelete(cradle.accountService.findById(employeeDeleted)!.employee_id)

            expect(getList().users.map((user) => user.account_id)).toEqual([adminId, blocked])
        })

        it('사용자가 늘어도 시트를 읽는 횟수는 같다', () => {
            const read = vi.spyOn(cradle.employeeSheet, 'read')
            getList()
            const before = read.mock.calls.length
            createUser('가')
            createUser('나')
            read.mockClear()
            getList()

            expect(read).toHaveBeenCalledTimes(before)
        })
    })

    describe('동기화 경고(sync_warning)', () => {
        const WARNING = '인사 명부와 퇴사자명부에 모두 있습니다'

        const warn = (accountId: number) => cradle.employeeService.syncAll({
            creates: [],
            changes: [{ employee_id: cradle.accountService.findById(accountId)!.employee_id, action: 'UPDATE', sync_warning: WARNING }],
        })

        it('목록과 상태·권한 변경의 응답에 사유가 있고, 경고가 없으면 빈 문자열이다. RAW는 읽지 않는다', () => {
            const warned = createUser('경고', { employeeNo: '1' })
            const normal = createUser('정상', { employeeNo: '2' })
            warn(warned)
            const raw = vi.spyOn(cradle.rawSheetClient, 'read')

            expect(find(warned).sync_warning).toBe(WARNING)
            expect(find(normal).sync_warning).toBe('')
            for (const [accountId, warning] of [[warned, WARNING], [normal, '']] as const) {
                expect(put('/admin/users/status', { account_id: accountId, status: 'BLOCKED' }).data)
                    .toMatchObject({ status: 'BLOCKED', sync_warning: warning })
                expect(put('/admin/users/role', { account_id: accountId, role_id: 2 }).data)
                    .toMatchObject({ role_id: 2, sync_warning: warning })
            }
            expect(raw).not.toHaveBeenCalled()
        })

        it('임의 사용자를 등록하면 새 열 5개는 빈 값이고, 수정해도 그대로다', () => {
            const empty = { english_nickname: '', position: '', job: '', category: '', sync_warning: '' }
            const profile = { name: '외부', email: 'guest@example.com', corporation: '', team: '', part: '' }
            const { data } = serverApi({ method: 'POST', url: '/admin/users', data: { ...profile, role_id: 2 }, token })
            const { account_id, sync_warning } = data as UserResponse
            const employee = () => cradle.employeeService.findById(cradle.accountService.findById(account_id)!.employee_id)

            expect(sync_warning).toBe('')
            expect(employee()).toMatchObject(empty)

            const updated = put('/admin/users', { ...profile, account_id, name: '새 이름' }).data

            expect(updated).toMatchObject({ name: '새 이름', sync_warning: '' })
            expect(employee()).toMatchObject(empty)
        })
    })

    describe('GET /admin/users/deleted', () => {
        const getDeleted = (requestToken: string | undefined = token) =>
            serverApi({ method: 'GET', url: '/admin/users/deleted', token: requestToken })
        const employeeIdOf = (accountId: number) => cradle.accountService.findById(accountId)!.employee_id

        it('없으면 빈 배열이다', () => {
            createUser('재직', { employeeNo: '1' })

            expect(getDeleted()).toEqual({ status: 200, data: [] })
        })

        it('삭제된 직원만 직원의 삭제 시각 최신순으로 돌려주고, 메일은 담지 않는다', () => {
            const older = employeeIdOf(createUser('먼저', { employeeNo: '20' }))
            const newer = employeeIdOf(createUser('나중', { employeeNo: '30' }))
            createUser('재직', { employeeNo: '10' })
            const guest = createUser('외부')
            cradle.accountService.softDeleteCustomUser({ account_id: guest, requester_id: adminId })
            const olderAt = () => cradle.employeeSheet.read().rows.find((row) => row.record.직원_id === String(older))!.record.삭제시각
            cradle.employeeService.softDelete(older)
            cradle.employeeService.softDelete(newer)

            const { status, data } = getDeleted()

            expect(status).toBe(200)
            expect(data).toEqual([
                { employee_id: newer, employee_no: '30', name: '나중', corporation: '법인', team: '팀', deleted_at: expect.any(String) },
                { employee_id: older, employee_no: '20', name: '먼저', corporation: '법인', team: '팀', deleted_at: olderAt() },
            ])
            expect(JSON.stringify(data)).not.toContain('@')
        })

        it('삭제 시각이 같으면 사번 순이다', () => {
            const ids = ['3', '1', '2'].map((employeeNo) => employeeIdOf(createUser(`직원${employeeNo}`, { employeeNo })))
            cradle.employeeService.syncAll({
                creates: [],
                changes: ids.map((employee_id) => ({ employee_id, action: 'DELETE', sync_warning: '' })),
            })

            const data = getDeleted().data as { employee_no: string }[]

            expect(data.map((employee) => employee.employee_no)).toEqual(['1', '2', '3'])
        })

        it('복구하면 목록에서 빠지고, 번호가 잘못된 행은 넣지 않는다', () => {
            const id = employeeIdOf(createUser('복구', { employeeNo: '1' }))
            cradle.employeeService.softDelete(id)
            const [record] = cradle.employeeSheet.read().rows.filter((row) => row.record.직원_id === String(id)).map((row) => row.record)
            cradle.employeeSheet.append({ ...record, 직원_id: 'x', 사번: '9' })

            expect((getDeleted().data as { employee_no: string }[]).map((employee) => employee.employee_no)).toEqual(['1'])

            cradle.employeeService.restore(id)

            expect(getDeleted().data).toEqual([])
        })

        it('로그인하지 않으면 401, 관리자가 아니면 403이다', () => {
            const userToken = login(createUser('일반', { employeeNo: '1' }))

            expect(getDeleted('').status).toBe(401)
            expect(getDeleted(userToken).status).toBe(403)
        })
    })

    describe('POST /admin/users', () => {
        const input = { name: '제인', email: ' Jane@Example.com ', role_id: 2, corporation: '협력사', team: '', part: '' }
        const post = (data: unknown) => serverApi({ method: 'POST', url: '/admin/users', data, token })

        it('사번이 빈 직원과 활성 계정을 한 잠금 안에서 하나씩 만든다', () => {
            turnOffInfoLog()
            const calls = watchedSheets()
            const count = lockCount()
            const { status, data } = post({ ...input, employee_no: '05001', status: 'BLOCKED', sub: 'x' })

            expect(status).toBe(200)
            expect(data).toMatchObject({
                type: 'CUSTOM', employee_no: '', name: '제인', corporation: '협력사', team: '', part: '', email: 'jane@example.com',
                role_id: 2, status: 'ACTIVE', has_logged_in: false, is_me: false,
            })
            expect(getList().users.at(-1)).toEqual(data)
            expect(sheets().map((sheet) => sheet.rows.length)).toEqual([2, 2])
            expect(lockCount()).toBe(count + 1)
            const writes = calls.flat().filter((call) => call.method === 'insert')
            expect(writes).toEqual([{ method: 'insert', locked: true }, { method: 'insert', locked: true }])
        })

        it.each([
            ['성명이 비어 있음', { name: ' ' }],
            ['메일이 비어 있음', { email: ' ' }],
            ['메일 형식이 아님', { email: 'jane' }],
            ['메일 형식이 아님', { email: 'jane@example' }],
            ['메일 형식이 아님', { email: 'a@b.com, c@d.com' }],
            ['이미 쓰는 메일(대소문자 무시)', { email: '관리자@EXAMPLE.com' }],
            ['없는 권한', { role_id: 99 }],
            ['권한이 빠짐', { role_id: undefined }],
            ['성명이 문자열이 아님', { name: 1 }],
            ['팀이 빠짐', { team: undefined }],
        ])('%s: 400이고 두 탭 모두 그대로다 (%j)', (_reason, change) => {
            const before = sheets()

            expect(post({ ...input, ...change }).status).toBe(400)
            expect(sheets()).toEqual(before)
        })

        it('요청에 값이 없으면 400이다', () => {
            expect(post(undefined).status).toBe(400)
        })
    })

    describe('PUT /admin/users', () => {
        const values = { name: '새 이름', email: 'new@example.com', corporation: '새 법인', team: '새 팀', part: '' }

        it('임의 사용자의 정보를 바꾸고 다른 값은 그대로 둔다', () => {
            const accountId = createUser('프레드', { roleId: 2 })
            const before = find(accountId)
            const { status, data } = put('/admin/users', { account_id: accountId, ...values, employee_no: '05001', role_id: 1, status: 'BLOCKED' })

            expect(status).toBe(200)
            expect(data).toEqual({ ...before, ...values })
            expect(find(accountId)).toEqual(data)
        })

        it('로그인한 적이 있으면 메일은 바꿀 수 없고 다른 값은 바꿀 수 있다', () => {
            const accountId = createUser('프레드')
            cradle.accountService.saveSub(accountId, 'google-sub-1')
            const { email } = find(accountId)
            const before = sheets()

            expect(put('/admin/users', { account_id: accountId, ...values }))
                .toMatchObject({ status: 400, data: { message: expect.stringContaining('메일은 바꿀 수 없습니다') } })
            expect(sheets()).toEqual(before)
            // 대소문자와 공백만 다르면 같은 메일이다
            expect(put('/admin/users', { account_id: accountId, ...values, email: ` ${email.toUpperCase()} ` }))
                .toMatchObject({ status: 200, data: { name: '새 이름', email } })
        })

        it('자기 자신의 정보도 바꿀 수 있다', () => {
            expect(put('/admin/users', { account_id: adminId, ...values })).toMatchObject({ status: 200, data: { name: '새 이름', is_me: true } })
        })

        it('같은 값이면 저장하지 않는다', () => {
            const accountId = createUser('프레드')
            const { name, email, corporation, team, part } = find(accountId)
            const updates = [vi.spyOn(cradle.accountSheet, 'update'), vi.spyOn(cradle.employeeSheet, 'update')]

            expect(put('/admin/users', { account_id: accountId, name, email, corporation, team, part }).status).toBe(200)
            updates.forEach((update) => expect(update).not.toHaveBeenCalled())
        })

        it('사번이 있는 직원은 바꿀 수 없다', () => {
            const accountId = createUser('프레드', { employeeNo: '05001' })
            const before = sheets()

            expect(put('/admin/users', { account_id: accountId, ...values }).status).toBe(400)
            expect(sheets()).toEqual(before)
        })

        it.each([
            { name: '' }, { email: '' }, { email: 'new' }, { email: '관리자@example.com' }, { part: undefined }, { account_id: 99 }, { account_id: '2' },
        ])('잘못된 값이면(%j) 400이고 두 탭 모두 그대로다', (change) => {
            const accountId = createUser('프레드')
            const before = sheets()

            expect(put('/admin/users', { account_id: accountId, ...values, ...change }).status).toBe(400)
            expect(sheets()).toEqual(before)
        })
    })

    describe('DELETE /admin/users', () => {
        const remove = (accountId: unknown) =>
            serverApi({ method: 'DELETE', url: '/admin/users', params: { account_id: accountId as string }, token })

        it('두 탭의 행은 남기고 삭제 시각을 기록하며, 목록에서 빠지고 토큰이 바로 거부된다', () => {
            const accountId = createUser('프레드')
            const userToken = login(accountId)
            const order: string[] = []
            const { update: updateAccount } = cradle.accountSheet
            const { update: updateEmployee } = cradle.employeeSheet
            vi.spyOn(cradle.accountSheet, 'update').mockImplementation((...args) => { order.push('계정'); updateAccount(...args) })
            vi.spyOn(cradle.employeeSheet, 'update').mockImplementation((...args) => { order.push('직원'); updateEmployee(...args) })
            turnOffInfoLog()
            const count = lockCount()

            expect(remove(String(accountId))).toEqual({ status: 200, data: null })
            expect(order).toEqual(['계정', '직원'])
            expect(lockCount()).toBe(count + 1)
            for (const { rows } of sheets()) {
                expect(rows).toHaveLength(2)
                expect(rows.map(({ record }) => record.삭제시각 !== '')).toEqual([false, true])
            }
            expect(getList().users.map((user) => user.account_id)).toEqual([adminId])
            expect(serverApi({ method: 'GET', url: '/me', token: userToken }).status).toBe(401)
        })

        it('삭제한 사용자의 메일로 다시 등록하면 새 번호로 만들어진다', () => {
            const accountId = createUser('프레드')
            const { email } = find(accountId)
            remove(String(accountId))
            const { status, data } = serverApi({
                method: 'POST', url: '/admin/users', token, data: { name: '프레드', email, role_id: 3, corporation: '', team: '', part: '' },
            })

            expect(status).toBe(200)
            expect((data as UserResponse).account_id).toBe(accountId + 1)
            expect((data as UserResponse).has_logged_in).toBe(false)
        })

        it('자기 자신은 삭제할 수 없다', () => {
            const before = sheets()

            expect(remove(String(adminId))).toMatchObject({ status: 400, data: { message: '자기 자신은 삭제할 수 없습니다' } })
            expect(sheets()).toEqual(before)
        })

        it('사번이 있는 직원은 삭제할 수 없다', () => {
            const accountId = createUser('프레드', { employeeNo: '05001' })
            const before = sheets()

            expect(remove(String(accountId)).status).toBe(400)
            expect(sheets()).toEqual(before)
        })

        it('이미 삭제된 사용자, 없는 번호, 잘못된 형식이면 400이다', () => {
            const accountId = createUser('프레드')
            remove(String(accountId))
            const before = sheets()

            for (const value of [String(accountId), '99', '', 'abc', '0', '1.5', undefined]) {
                expect(remove(value).status, String(value)).toBe(400)
            }
            expect(sheets()).toEqual(before)
        })
    })

    describe('PUT /admin/users/status', () => {
        it('차단하면 쓰던 토큰이 바로 거부되고, 활성으로 바꾸면 다시 쓸 수 있다', () => {
            const accountId = createUser('프레드', { employeeNo: '1' })
            const userToken = login(accountId)
            const me = () => serverApi({ method: 'GET', url: '/me', token: userToken }).status
            expect(me()).toBe(200)

            expect(put('/admin/users/status', { account_id: accountId, status: 'BLOCKED' }))
                .toMatchObject({ status: 200, data: { account_id: accountId, status: 'BLOCKED', is_me: false } })
            expect(me()).toBe(401)
            expect(find(accountId).status).toBe('BLOCKED')

            expect(put('/admin/users/status', { account_id: accountId, status: 'ACTIVE' })).toMatchObject({ data: { status: 'ACTIVE' } })
            expect(serverApi({ method: 'GET', url: '/me', token: login(accountId) }).status).toBe(200)
        })

        it.each([undefined, '', '활성', 'active', 1])('상태가 잘못되면(%j) 400이고 바뀌지 않는다', (status) => {
            const accountId = createUser('프레드')
            const before = sheets()

            expect(put('/admin/users/status', { account_id: accountId, status }).status).toBe(400)
            expect(sheets()).toEqual(before)
        })
    })

    describe('PUT /admin/users/role', () => {
        it('권한을 바꾸면 다음 요청부터 적용된다', () => {
            const accountId = createUser('프레드')
            const userToken = login(accountId)
            const callAdminApi = () => serverApi({ method: 'GET', url: '/admin/users', token: userToken }).status
            expect(callAdminApi()).toBe(403)

            expect(put('/admin/users/role', { account_id: accountId, role_id: 1 })).toMatchObject({ status: 200, data: { role_id: 1 } })
            expect(callAdminApi()).toBe(200)
            put('/admin/users/role', { account_id: accountId, role_id: 2 })
            expect(callAdminApi()).toBe(403)
            expect(find(accountId).role_id).toBe(2)
        })

        it.each([99, 4])('없거나 삭제된 권한이면(%i) 400이고 바뀌지 않는다', (roleId) => {
            // 4번은 삭제된 행이고 99번은 행이 없다
            expect(insertDeletedRole(cradle)).toBe(4)
            const accountId = createUser('프레드')
            const before = sheets()

            expect(put('/admin/users/role', { account_id: accountId, role_id: roleId }))
                .toMatchObject({ status: 400, data: { message: `없는 권한입니다: ${roleId}` } })
            expect(sheets()).toEqual(before)
        })

        it.each([undefined, '2', 0, 1.5, null])('권한 번호의 형식이 잘못되면(%j) 400이다', (roleId) => {
            expect(put('/admin/users/role', { account_id: createUser('프레드'), role_id: roleId }).status).toBe(400)
        })
    })

    describe('저장을 기다리는 동안 다른 관리자가 먼저 바꿨을 때', () => {
        const input = { name: '제인', email: 'jane@example.com', corporation: '', team: '', part: '' }
        let otherId: number
        let targetId: number

        beforeEach(() => {
            otherId = createUser('다른관리자', { roleId: 1 })
            targetId = createUser('프레드')
        })
        afterEach(() => vi.restoreAllMocks())

        const send: Record<string, () => ApiResponse> = {
            등록: () => serverApi({ method: 'POST', url: '/admin/users', data: { ...input, role_id: 3 }, token }),
            수정: () => put('/admin/users', { ...input, account_id: targetId }),
            '상태 변경': () => put('/admin/users/status', { account_id: otherId, status: 'BLOCKED' }),
            '권한 변경': () => put('/admin/users/role', { account_id: otherId, role_id: 3 }),
            삭제: () => serverApi({ method: 'DELETE', url: '/admin/users', params: { account_id: String(otherId) }, token }),
        }
        const lose: Record<string, () => void> = {
            차단: () => cradle.accountService.changeStatus({ account_id: adminId, status: 'BLOCKED', requester_id: otherId }),
            '권한 내림': () => cradle.accountService.changeRole({ account_id: adminId, role_id: 3, requester_id: otherId }),
            삭제: () => cradle.accountService.softDeleteCustomUser({ account_id: adminId, requester_id: otherId }),
        }

        it.each(Object.keys(send).flatMap((action) => Object.keys(lose).map((by) => [action, by])))(
            '%s: 요청한 관리자가 그 사이 %s되면 403이고 아무것도 바꾸지 않는다', (action, by) => {
                let after: unknown
                beforeNextLock(cradle.lock, () => {
                    lose[by]()
                    after = sheets()
                })

                expect(send[action]().status).toBe(403)
                expect(sheets()).toEqual(after)
                expect(cradle.accountService.findById(otherId)).toMatchObject({ status: 'ACTIVE', is_admin: true })
            },
        )
    })

    describe('시트에 잘못된 행이 있을 때', () => {
        const input = { name: '제인', email: 'jane@example.com', corporation: '', team: '', part: '' }

        beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}))
        afterEach(() => vi.restoreAllMocks())

        /** 시트에서 한 칸을 직접 바꾼다. rowNumber는 시트의 행 번호다. */
        function breakCell(sheet: SheetClient, rowNumber: number, column: string, value: string): void {
            const read = sheet.read.bind(sheet)
            vi.spyOn(sheet, 'read').mockImplementation(() => {
                const table = read()
                table.rows.find((row) => row.rowNumber === rowNumber)!.record[column] = value
                return table
            })
        }

        it.each(['계정_id', '직원_id', '권한_id'])('직원_계정의 %s가 비면 그 사람만 빠지고, 등록과 메일 변경만 거부한다', (column) => {
            const broken = createUser('고장')
            const accountId = createUser('프레드')
            const brokenToken = login(broken)
            const userToken = login(accountId)
            breakCell(cradle.accountSheet, 3, column, '')
            const before = sheets()

            expect(serverApi({ method: 'GET', url: '/me', token: brokenToken }).status).toBe(401)
            expect(serverApi({ method: 'GET', url: '/me', token: userToken }).status).toBe(200)
            expect(getList().users.map((user) => user.account_id)).toEqual([adminId, accountId])

            const message = expect.stringContaining(`'직원_계정' 탭에 잘못된 값이 있어 저장할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: 3행의 ${column}`)
            expect(serverApi({ method: 'POST', url: '/admin/users', data: { ...input, role_id: 3 }, token })).toMatchObject({ status: 400, data: { message } })
            expect(put('/admin/users', { ...input, account_id: accountId })).toMatchObject({ status: 400, data: { message } })
            expect(sheets()).toEqual(before)

            const { email } = find(accountId)
            expect(put('/admin/users', { ...input, email, account_id: accountId }).status).toBe(200)
            expect(put('/admin/users/status', { account_id: accountId, status: 'BLOCKED' }).status).toBe(200)
            expect(cradle.accountService.saveSub(accountId, 'google-sub-1').sub).toBe('google-sub-1')
            expect(serverApi({ method: 'DELETE', url: '/admin/users', params: { account_id: String(accountId) }, token }).status).toBe(200)
        })

        it('직원의 직원_id가 잘못되면 그 사람만 빠지고 등록을 거부한다', () => {
            createUser('고장')
            const accountId = createUser('프레드')
            breakCell(cradle.employeeSheet, 3, '직원_id', 'abc')
            const before = sheets()

            expect(getList().users.map((user) => user.account_id)).toEqual([adminId, accountId])
            expect(serverApi({ method: 'POST', url: '/admin/users', data: { ...input, role_id: 3 }, token }))
                .toMatchObject({ status: 400, data: { message: expect.stringContaining('3행의 직원_id') } })
            expect(sheets()).toEqual(before)
            expect(put('/admin/users', { ...input, account_id: accountId }).status).toBe(200)
        })

        it('권한의 권한_id가 잘못되면 그 권한만 고를 수 없다', () => {
            const accountId = createUser('프레드')
            breakCell(cradle.roleSheet, 3, '권한_id', '')

            expect(getList().roles.map((role) => role.role_id)).toEqual([1, 3])
            expect(put('/admin/users/role', { account_id: accountId, role_id: 2 }).status).toBe(400)
            expect(put('/admin/users/role', { account_id: accountId, role_id: 1 }).status).toBe(200)
        })
    })

    describe.each([
        ['status', { status: 'BLOCKED' }, { status: 'ACTIVE' }],
        ['role', { role_id: 2 }, { role_id: 3 }],
    ])('PUT /admin/users/%s 공통 규칙', (path, change, current) => {
        const url = `/admin/users/${path}`

        it('바뀐 값과 수정 시각만 저장하고, 잠금 안에서 읽고 쓴다', () => {
            const accountId = createUser('프레드')
            const before = cradle.accountService.findById(accountId)!
            const calls = watchLock(cradle.accountSheet, cradle.lock)
            put(url, { account_id: accountId, ...change })
            const updateIndex = calls.findIndex((call) => call.method === 'update')

            expect(calls.slice(updateIndex - 1, updateIndex + 1)).toEqual([
                { method: 'read', locked: true }, { method: 'update', locked: true },
            ])
            const after = cradle.accountService.findById(accountId)!
            expect(after).toEqual({ ...before, ...change, updated_at: after.updated_at })
            expect(after.updated_at > before.updated_at).toBe(true)
        })

        it('같은 값이면 저장하지 않고 수정 시각도 바뀌지 않는다', () => {
            const accountId = createUser('프레드')
            const before = updatedAt(accountId)
            const update = vi.spyOn(cradle.accountSheet, 'update')

            expect(put(url, { account_id: accountId, ...current }).status).toBe(200)
            expect(update).not.toHaveBeenCalled()
            expect(updatedAt(accountId)).toBe(before)
        })

        it('자기 자신은 바꿀 수 없다', () => {
            const before = sheets()

            expect(put(url, { account_id: adminId, ...change }))
                .toMatchObject({ status: 400, data: { message: expect.stringContaining('자기 자신의') } })
            expect(sheets()).toEqual(before)
        })

        it('없거나 삭제된 사용자는 바꿀 수 없다', () => {
            const accountDeleted = createUser('계정삭제')
            const employeeDeleted = createUser('직원삭제')
            cradle.accountService.softDelete(accountDeleted)
            cradle.employeeService.softDelete(cradle.accountService.findById(employeeDeleted)!.employee_id)
            const before = sheets()

            for (const accountId of [accountDeleted, employeeDeleted, 99]) {
                expect(put(url, { account_id: accountId, ...change }).status, String(accountId)).toBe(400)
            }
            expect(sheets()).toEqual(before)
        })

        it.each([undefined, '1', 0, null])('계정 번호의 형식이 잘못되면(%j) 400이다', (accountId) => {
            expect(put(url, { account_id: accountId, ...change }).status).toBe(400)
        })

        it('요청에 값이 없으면 400이다', () => {
            expect(put(url, undefined).status).toBe(400)
        })
    })
})
