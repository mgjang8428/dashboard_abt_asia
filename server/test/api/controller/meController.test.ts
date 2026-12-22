import { beforeEach, describe, expect, it } from 'vitest'
import { container } from '../../../src/config/container.ts'
import { serverApi } from '../../../src/main.ts'
import { registerFakes } from '../../support/fakes.ts'

describe('meController', () => {
    let accountNum: number
    let token: string

    beforeEach(() => {
        const { accountService, sessionService } = registerFakes(container).cradle
        accountNum = accountService.create('fred@example.com').account_num!
        token = sessionService.create(accountNum).accessToken
    })

    /** 계정에 연결된 사용자를 만든다. */
    function createUser(account_num: number, name: string) {
        return container.cradle.userService.create({
            account_num,
            employee_no: `26-${name}`,
            name,
            english_name: 'Fred',
            corporation: '법인',
            work_location: '서울',
            team: '팀',
            part: '파트',
            position: '직책',
            job: '직무',
            employment_type: '정규직',
            group_joined_on: '2026-01-02',
        })
    }

    it('메일과 화면에 필요한 사용자 정보만 돌려준다', () => {
        createUser(container.cradle.accountService.create('jane@example.com').account_num!, '제인')
        createUser(accountNum, '프레드')

        // 번호, sub, 사번 등 다른 값이 섞이면 실패한다
        expect(serverApi({ method: 'GET', url: '/me', token })).toEqual({
            status: 200,
            data: {
                email: 'fred@example.com',
                user: {
                    name: '프레드',
                    english_name: 'Fred',
                    corporation: '법인',
                    team: '팀',
                    part: '파트',
                    position: '직책',
                },
            },
        })
    })

    it('연결된 사용자가 없거나 삭제됐으면 user가 null이다', () => {
        const expected = { status: 200, data: { email: 'fred@example.com', user: null } }
        expect(serverApi({ method: 'GET', url: '/me', token })).toEqual(expected)

        container.cradle.userService.softDelete(createUser(accountNum, '프레드').user_num!)
        expect(serverApi({ method: 'GET', url: '/me', token })).toEqual(expected)
    })

    it('로그인하지 않으면 401이다', () => {
        expect(serverApi({ method: 'GET', url: '/me' }).status).toBe(401)
    })
})
