import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LockTimeoutError } from '../../../src/common/errors.ts'
import { ScriptLock } from '../../../src/common/lock/scriptLock.ts'

describe('ScriptLock', () => {
    let calls: string[]
    let lock: ScriptLock

    beforeEach(() => {
        calls = []
        lock = new ScriptLock()
        vi.stubGlobal('LockService', {
            getScriptLock: () => ({ waitLock: () => calls.push('잠금'), releaseLock: () => calls.push('풀기') }),
        })
        vi.stubGlobal('SpreadsheetApp', { flush: () => calls.push('반영') })
    })

    afterEach(() => vi.unstubAllGlobals())

    it('실행한 뒤 시트에 반영하고 잠금을 푼다', () => {
        expect(lock.run(() => calls.push('작업') && '결과')).toBe('결과')
        expect(calls).toEqual(['잠금', '작업', '반영', '풀기'])
    })

    it('잠금 안에서 다시 걸면 바깥 작업이 끝날 때까지 풀지 않는다', () => {
        lock.run(() => {
            lock.run(() => calls.push('안쪽1'))
            lock.run(() => calls.push('안쪽2'))
            calls.push('바깥')
        })

        expect(calls).toEqual(['잠금', '안쪽1', '안쪽2', '바깥', '반영', '풀기'])
    })

    it('기다려도 얻지 못하면 LockTimeoutError를 내고 작업하지 않으며, 다음에 다시 잠근다', () => {
        const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const releaseLock = vi.fn()
        vi.stubGlobal('LockService', {
            getScriptLock: () => ({ waitLock: () => { throw new Error('Lock timeout') }, releaseLock }),
        })
        const task = vi.fn()

        expect(() => lock.run(task)).toThrow(LockTimeoutError)
        expect(() => lock.run(task)).toThrow('다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요')
        expect(task).not.toHaveBeenCalled()
        expect(releaseLock).not.toHaveBeenCalled()
        expect(log).toHaveBeenCalledWith('잠금 대기 실패: Error: Lock timeout')
        log.mockRestore()
    })

    it('에러가 난 뒤 반영까지 실패해도 원래 에러를 내고 잠금을 푼다', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.stubGlobal('SpreadsheetApp', { flush: () => { throw new Error('반영 실패') } })

        expect(() => lock.run(() => { throw new Error('작업 실패') })).toThrow('작업 실패')
        expect(calls).toEqual(['잠금', '풀기'])
        expect(log).toHaveBeenCalledOnce()
        log.mockRestore()
    })

    it('에러가 나도 쓴 값을 반영한 뒤 풀고, 다음에 다시 잠근다', () => {
        const fail = () => lock.run(() => {
            throw new Error('실패')
        })

        expect(() => lock.run(fail)).toThrow('실패')
        expect(calls).toEqual(['잠금', '반영', '풀기'])
        lock.run(() => calls.push('작업'))
        expect(calls.slice(3)).toEqual(['잠금', '작업', '반영', '풀기'])
    })
})
