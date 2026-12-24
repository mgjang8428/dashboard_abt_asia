import { describe, expect, it } from 'vitest'
import { createAppContainer } from '../../src/config/container.ts'

describe('container', () => {
    it('등록한 것을 모두 만들 수 있다', () => {
        const container = createAppContainer()

        for (const name of Object.keys(container.registrations)) {
            expect(container.resolve(name), name).toBeDefined()
        }
    })

    it('같은 것을 여러 번 꺼내면 한 번만 만든다', () => {
        const { cradle } = createAppContainer()

        expect(cradle.accountService).toBe(cradle.accountService)
    })
})
