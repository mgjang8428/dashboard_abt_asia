import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserListResponse, UserResponse } from '../../../../src/api/dto/admin/userDto.ts'
import type { ApiResponse } from '../../../../src/api/types.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { deleteRole, registerFakes, watchLock } from '../../../support/fakes.ts'

describe('userController', () => {
    let cradle: Cradle
    let adminId: number
    let token: string

    beforeEach(() => {
        cradle = registerFakes(container).cradle
        adminId = createUser('관리자', { roleId: 1 })
        token = login(adminId)
    })

    function createUser(name: string, { employeeNo = '', roleId = 4 } = {}): number {
        const { employee_id } = cradle.employeeService.create({
            employee_no: employeeNo, name, corporation: '법인', team: '팀', part: '파트', joined_on: '2026-01-02',
        })
        return cradle.accountService.create({ employee_id, email: `${name}@example.com`, role_id: roleId }).account_id
    }

    const login = (accountId: number): string => cradle.sessionService.create(accountId).accessToken
    const put = (url: string, data: unknown): ApiResponse => serverApi({ method: 'PUT', url, data, token })
    const getList = () => serverApi({ method: 'GET', url: '/admin/users', token }).data as UserListResponse
    const find = (accountId: number): UserResponse => getList().users.find((user) => user.account_id === accountId)!
    const updatedAt = (accountId: number) => cradle.accountService.findById(accountId)!.updated_at
    const sheets = () => [cradle.accountSheet.read(), cradle.employeeSheet.read()]

    describe('GET /admin/users', () => {
        it('직원과 임의 사용자를 구분하고 화면에 필요한 값만 돌려준다', () => {
            const accountId = createUser('프레드', { employeeNo: '05001' })
            const { created_at } = cradle.accountService.saveSub(accountId, 'google-sub-1')

            const { users, roles } = getList()

            // sub 등 다른 값이 섞이면 실패한다
            expect(users[1]).toEqual({
                account_id: accountId, type: 'EMPLOYEE', employee_no: '05001', name: '프레드', corporation: '법인', team: '팀',
                part: '파트', email: '프레드@example.com', role_id: 4, status: 'ACTIVE', has_logged_in: true, is_me: false, created_at,
            })
            expect(users[0]).toMatchObject({ account_id: adminId, type: 'CUSTOM', employee_no: '', has_logged_in: false, is_me: true })
            expect(roles).toEqual([
                { role_id: 1, name: '관리자' }, { role_id: 2, name: 'C레벨' }, { role_id: 3, name: '면접관' }, { role_id: 4, name: '일반' },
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

        it.each([99, 3])('없거나 삭제된 권한이면(%i) 400이고 바뀌지 않는다', (roleId) => {
            deleteRole(cradle, 3)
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

    describe.each([
        ['status', { status: 'BLOCKED' }, { status: 'ACTIVE' }],
        ['role', { role_id: 2 }, { role_id: 4 }],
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
                .toMatchObject({ status: 400, data: { message: '자기 자신의 상태와 권한은 바꿀 수 없습니다' } })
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
