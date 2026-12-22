import { afterEach, describe, expect, it, vi } from 'vitest'
import viteConfig from '../vite.config.ts'
import { routes } from '../src/api/route/index.ts'
import * as main from '../src/main.ts'
import type { Handler } from '../src/api/types.ts'

describe('main', () => {
    afterEach(() => {
        delete routes['GET /test']
    })

    it('serverApi는 등록한 라우트에 실제 필터 설정을 적용한다', () => {
        const controller = vi.fn<Handler>()
        routes['GET /test'] = controller

        expect(main.serverApi({ method: 'GET', url: '/test' }).status).toBe(401)
        expect(main.serverApi({ method: 'GET', url: '/none' }).status).toBe(404)
        expect(controller).not.toHaveBeenCalled()
    })

    // GAS는 빌드 결과의 전역 함수만 부를 수 있어, gasFunctions에 빠지면 실행할 수 없다
    it('export한 함수는 모두 빌드 결과에 전역 함수로 만들어진다', () => {
        const { footer } = viteConfig.build!.rolldownOptions!.output as { footer: string }

        for (const name of Object.keys(main)) {
            expect(footer, name).toContain(`function ${name}(`)
        }
    })
})
