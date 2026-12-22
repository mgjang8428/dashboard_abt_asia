import { afterEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../src/api/callServer.ts'
import type { ApiRequest } from '../../src/api/types.ts'

describe('callServer', () => {
  const request: ApiRequest = { method: 'GET', url: '/items' }

  afterEach(() => vi.unstubAllGlobals())

  /** google.script.run처럼 핸들러를 등록한 뒤 부르는 가짜. */
  function stubRun(serverApi: (request: ApiRequest, onSuccess: (value: never) => void, onFailure: (error: Error) => void) => void) {
    let onSuccess: (value: never) => void
    let onFailure: (error: Error) => void
    const run = {
      withSuccessHandler(handler: typeof onSuccess) {
        onSuccess = handler
        return run
      },
      withFailureHandler(handler: typeof onFailure) {
        onFailure = handler
        return run
      },
      serverApi: (value: ApiRequest) => serverApi(value, onSuccess, onFailure),
    }
    vi.stubGlobal('window', { google: { script: { run } } })
  }

  it('에러 응답도 그대로 돌려준다', async () => {
    stubRun((value, onSuccess) => onSuccess({ status: 404, data: value.url } as never))

    expect(await callServer(request)).toEqual({ status: 404, data: '/items' })
  })

  it('통신에 실패하면 에러를 낸다', async () => {
    stubRun((_value, _onSuccess, onFailure) => onFailure(new Error('연결 끊김')))

    await expect(callServer(request)).rejects.toThrow('연결 끊김')
  })

  it('GAS가 아니면 에러를 낸다', async () => {
    vi.stubGlobal('window', {})

    await expect(callServer(request)).rejects.toThrow('GAS 환경이 아닙니다')
  })
})
