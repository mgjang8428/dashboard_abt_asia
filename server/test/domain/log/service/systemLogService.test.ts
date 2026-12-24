import { asValue } from 'awilix/browser'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LogLevel, Logger } from '../../../../src/common/logger/logger.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import type { SystemLogService } from '../../../../src/domain/log/service/systemLogService.ts'
import { SystemSetting } from '../../../../src/domain/setting/entity/systemSetting.ts'
import { beforeNextLock, createTestContainer, watchLock, type FakeLock } from '../../../support/fakes.ts'

describe('systemLogService', () => {
    let cradle: Cradle
    let logger: Logger
    let service: SystemLogService
    let now: Date

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        now = new Date('2026-12-24T05:03:21Z')
        cradle = createTestContainer().register({ now: asValue(() => now) }).cradle
        logger = cradle.logger
        service = cradle.systemLogService
    })
    afterEach(() => vi.restoreAllMocks())

    const rows = () => cradle.logSheet.read().rows.map(({ record }) => ({ ...record, 로그: JSON.parse(record.로그) as unknown[] }))
    const index = () => rows().map((row) => [row['날짜' as never], row['순번' as never], row.로그.length])
    const view = (date: string, level: LogLevel | null = null, before: number | null = null) => service.findPage({ date, level, before })
    const messages = (date: string) => view(date).logs.map(({ message }) => message)
    function write(message: string): void {
        logger.info(message)
        service.save('GET /me')
    }

    it('요청 하나의 로그를 잠금 안에서 한 번에 쓴다', () => {
        const calls = watchLock(cradle.logSheet, cradle.lock)
        const append = vi.spyOn(cradle.logSheet, 'append')
        logger.info('가')
        logger.warn('나')
        service.save('PUT /admin/users')

        expect(rows()).toEqual([{ 날짜: '2026-12-24', 순번: '1', DEBUG: '0', INFO: '1', WARN: '1', ERROR: '0', 로그: [
            { time: '14:03:21', level: 'INFO', api: 'PUT /admin/users', message: '가' },
            { time: '14:03:21', level: 'WARN', api: 'PUT /admin/users', message: '나' },
        ] }])
        expect(append).toHaveBeenCalledOnce()
        expect((cradle.lock as FakeLock).count).toBe(1)
        expect(calls.filter(({ method }) => method !== 'read').every(({ locked }) => locked)).toBe(true)
    })

    it('남길 로그가 없으면 시트와 잠금을 건드리지 않는다', () => {
        const read = vi.spyOn(cradle.logSheet, 'readColumns')
        service.save('GET /me')
        expect(read).not.toHaveBeenCalled()
        expect((cradle.lock as FakeLock).count).toBe(0)
    })

    it.each([
        [false, false, ['WARN', 'ERROR']],
        [false, true, ['INFO', 'WARN', 'ERROR']],
        [true, false, ['DEBUG', 'WARN', 'ERROR']],
        [true, true, ['DEBUG', 'INFO', 'WARN', 'ERROR']],
    ])('DEBUG %s, INFO %s이면 켠 레벨과 WARN, ERROR만 저장한다', (log_debug, log_info, levels) => {
        cradle.settingRepository.update(new SystemSetting({ log_debug, log_info }))
        logger.debug('가')
        logger.info('나')
        logger.warn('다')
        logger.error('라')
        service.save('GET /me')
        expect(view('2026-12-24').logs.map(({ level }) => level).reverse()).toEqual(levels)
        // 시트에 남기지 않는 레벨도 GAS 실행 기록에는 남는다
        expect(console.log).toHaveBeenCalledWith('가')
        expect(console.info).toHaveBeenCalledWith('나')
    })

    it('끈 레벨만 있으면 시트와 잠금을 건드리지 않는다', () => {
        const read = vi.spyOn(cradle.logSheet, 'readColumns')
        logger.debug('가')
        service.save('GET /me')
        expect(read).not.toHaveBeenCalled()
        expect((cradle.lock as FakeLock).count).toBe(0)
    })

    it('같은 날은 같은 행에 덧붙이고, 한국 시간으로 날짜가 바뀌면 새 행에 쓴다', () => {
        write('가')
        write('나')
        now = new Date('2026-12-24T14:59:59Z')
        logger.info('자정 전')
        now = new Date('2026-12-24T15:00:00Z')
        logger.info('자정')
        service.save('GET /me')

        expect(index()).toEqual([['2026-12-24', '1', 3], ['2026-12-25', '1', 1]])
        expect(service.findDates()).toEqual(['2026-12-25', '2026-12-24'])
        expect(messages('2026-12-24')).toEqual(['자정 전', '나', '가'])
    })

    it('셀이 45,000자를 넘기 전에 다음 순번으로 나누고, 볼 때는 하루로 합친다', () => {
        const sent = Array.from({ length: 100 }, (_, i) => `${i}`.padEnd(1_000, '가'))
        sent.slice(0, 50).forEach((message) => logger.info(message))
        service.save('GET /me')
        sent.slice(50).forEach((message) => write(message))

        expect(index().map(([date, part]) => [date, part])).toEqual([['2026-12-24', '1'], ['2026-12-24', '2'], ['2026-12-24', '3']])
        cradle.logSheet.read().rows.forEach(({ record }) => expect(record.로그.length).toBeLessThanOrEqual(45_000))
        // 200건이 안 되므로 한 번에 모두 보인다
        expect(messages('2026-12-24')).toEqual([...sent].reverse())
    })

    it.each(['메모', '', '{"a":1}', '[1]', '[{"level":"INFO"}]'])('읽을 수 없는 셀(%j)은 덮어쓰지 않고 다음 순번에 쓴다', (broken) => {
        cradle.logSheet.append({ 날짜: '2026-12-24', 순번: '1', 로그: broken })
        write('가')

        expect(cradle.logSheet.read().rows[0].record.로그).toBe(broken)
        expect(cradle.logSheet.read().rows[1].record.순번).toBe('2')
        expect(view('2026-12-24')).toMatchObject({ has_unreadable: true, logs: [{ message: '가' }] })
    })

    it('순번이 잘못되거나 날짜가 빈 행이 있어도 저장하고 읽는다', () => {
        cradle.logSheet.append({ 날짜: '', 순번: 'x', 로그: '[]' })
        cradle.logSheet.append({ 날짜: '2026-12-24T00:00:00+09:00', 순번: 'x', 로그: '[]' })
        write('가')

        expect(service.findDates()).toEqual(['2026-12-24'])
        expect(messages('2026-12-24')).toEqual(['가'])
    })

    it('긴 내용은 1,000자까지, API는 200자까지만 적는다', () => {
        logger.info('가'.repeat(2_000))
        service.save('나'.repeat(500))
        const [{ message, api }] = view('2026-12-24').logs
        expect([message.length, api.length]).toEqual([1_000, 200])
    })

    it('저장에 실패해도 에러를 내지 않고, 실패한 로그를 다음 요청에 섞지 않는다', () => {
        vi.spyOn(cradle.lock, 'run').mockImplementationOnce((_task, waitMs) => {
            throw new Error(`대기 ${waitMs}`)
        })
        expect(() => write('가')).not.toThrow()
        expect(console.error).toHaveBeenCalledExactlyOnceWith('시스템 로그 저장·정리 실패: Error: 대기 3000')
        write('나')
        expect(messages('2026-12-24')).toEqual(['나'])
    })

    it('고른 날짜의 행만 모두 지우고, 지운 기록을 남긴다', () => {
        cradle.logSheet.append({ 날짜: '2026-12-20', 순번: '1', 로그: '[]' })
        write('가')
        cradle.logSheet.append({ 날짜: '2026-12-20', 순번: '2', 로그: '메모' })

        service.deleteByDate('2026-12-20')
        service.save('DELETE /admin/logs')
        expect(index()).toEqual([['2026-12-24', '1', 2]])
        expect(view('2026-12-24').logs[0]).toMatchObject({ level: 'WARN', message: '로그 삭제: 2026-12-20' })

        // 오늘을 지우면 지운 기록만 남는다
        service.deleteByDate('2026-12-24')
        service.save('DELETE /admin/logs')
        expect(messages('2026-12-24')).toEqual(['로그 삭제: 2026-12-24'])
    })

    it('로그가 없는 날짜를 지우면 기록도 남기지 않는다', () => {
        service.deleteByDate('2026-12-20')
        expect(logger.take()).toEqual([])
    })

    it('모든 행을 잠금 안에서 지우고, 지운 기록이 오늘의 첫 행이 된다', () => {
        cradle.logSheet.append({ 날짜: '2026-12-20', 순번: '1', 로그: '[]' })
        cradle.logSheet.append({ 날짜: '', 순번: 'x', 로그: '메모' })
        write('가')
        const deleteAllRows = cradle.logSheet.deleteAllRows
        const locked: boolean[] = []
        vi.spyOn(cradle.logSheet, 'deleteAllRows').mockImplementation(() => {
            locked.push((cradle.lock as FakeLock).locked)
            return deleteAllRows()
        })

        service.deleteAll()
        expect(rows()).toEqual([])
        service.save('DELETE /admin/logs/all')

        expect(locked).toEqual([true])
        expect(index()).toEqual([['2026-12-24', '1', 1]])
        expect(view('2026-12-24').logs).toEqual([{ time: '14:03:21', level: 'WARN', api: 'DELETE /admin/logs/all', message: '전체 로그 삭제' }])

        // 이어서 생긴 로그는 같은 행에 덧붙는다
        write('나')
        expect(index()).toEqual([['2026-12-24', '1', 2]])
    })

    it('지울 행이 없으면 전체 삭제 기록도 남기지 않는다', () => {
        service.deleteAll()
        expect(logger.take()).toEqual([])
    })

    /** 끝까지 이어서 불러온다. */
    function readAll(level: LogLevel | null) {
        const pages = [view('2026-12-24', level)]
        while (pages.at(-1)!.next_before !== null) {
            pages.push(view('2026-12-24', level, pages.at(-1)!.next_before))
        }
        return pages
    }

    it('나눠 불러온 것을 이으면 빠지거나 겹치지 않고, 건수는 언제나 그날 전체다', () => {
        cradle.settingRepository.update(new SystemSetting({ log_debug: true, log_info: true }))
        for (let i = 0; i < 1_500; i += 1) {
            if (i % 700 === 3) {
                logger.error(`${i}`)
            } else {
                logger.debug(`${i}`.padEnd(60, '.'))
            }
        }
        service.save('GET /me')
        const readRows = vi.spyOn(cradle.logSheet, 'readRows')

        const all = readAll(null)
        expect(all.length).toBeGreaterThan(2)
        expect(all.flatMap(({ logs }) => logs.map(({ message }) => parseInt(message)))).toEqual(Array.from({ length: 1_500 }, (_, i) => 1_499 - i))
        all.forEach(({ counts, logs }) => {
            expect(counts).toEqual({ DEBUG: 1_497, INFO: 0, WARN: 0, ERROR: 3 })
            expect(logs.length).toBeGreaterThan(0)
        })

        // 레벨을 고르면 그 레벨이 있는 행만 읽는다
        readRows.mockClear()
        const errors = readAll('ERROR')
        expect(errors.map(({ logs }) => logs.map(({ message }) => message))).toEqual([['1403', '703', '3']])
        expect(readRows.mock.calls[0][0].length).toBeLessThan(rows().length)
        expect(readAll('INFO')).toMatchObject([{ logs: [], next_before: null }])
    })

    it('순번이 같은 행이 있어도 나눠 볼 때 빠지지 않는다', () => {
        const add = (part: string, message: string) => cradle.logSheet.append({
            날짜: '2026-12-24', 순번: part, DEBUG: '0', INFO: '200', WARN: '0', ERROR: '0', 로그: JSON.stringify([{ time: '', level: 'INFO', api: '', message }]),
        })
        add('1', '가')
        add('2', '나')
        add('2', '다')

        expect(readAll(null).map(({ logs }) => logs.map(({ message }) => message).sort())).toEqual([['나', '다'], ['가']])
    })

    describe('자동 삭제', () => {
        const dates = () => cradle.logSheet.read().rows.map(({ record }) => record.날짜)

        beforeEach(() => ['2026-11-23', '2026-11-24', '2025-12-31', '', '메모'].forEach((date) => cradle.logSheet.append({ 날짜: date, 순번: '1', 로그: '[]' })))

        it('그날의 첫 로그를 저장할 때 30일이 지난 날짜만 지운다', () => {
            write('가')
            expect(dates()).toEqual(['2026-11-24', '', '메모', '2026-12-24'])
            expect(messages('2026-12-24')).toEqual(['가'])

            // 그날의 첫 로그가 아니면 지우지 않는다
            const deleteRows = vi.spyOn(cradle.logSheet, 'deleteRows')
            write('나')
            expect(deleteRows).not.toHaveBeenCalled()
        })

        it('지우지 못해도 새 로그는 저장된다', () => {
            vi.spyOn(cradle.logSheet, 'deleteRows').mockImplementation(() => { throw new Error('실패') })
            expect(() => write('가')).not.toThrow()
            expect(messages('2026-12-24')).toEqual(['가'])
        })
    })

    describe('한 번만 적는 로그', () => {
        function warnOnce(...messages: string[]): void {
            messages.forEach((message) => logger.warnOnce(message))
            service.save('GET /me')
        }
        const writes = () => [vi.spyOn(cradle.logSheet, 'append'), vi.spyOn(cradle.logSheet, 'updateRow')]

        it('이미 적혀 있으면 잠금을 걸지 않고 시트에 쓰지 않는다', () => {
            warnOnce('가', '나')
            const spies = writes()
            const count = (cradle.lock as FakeLock).count

            warnOnce('가')
            warnOnce('나', '가')

            expect(messages('2026-12-24')).toEqual(['나', '가'])
            expect((cradle.lock as FakeLock).count).toBe(count)
            spies.forEach((spy) => expect(spy).not.toHaveBeenCalled())
        })

        it('새 내용과 다른 로그는 적고, 이미 있는 것만 뺀다', () => {
            warnOnce('가')
            logger.info('로그인')

            warnOnce('가', '나')
            write('로그인')

            expect(messages('2026-12-24').reverse()).toEqual(['가', '로그인', '나', '로그인'])
        })

        it('내용이 같아도 warn은 모두 남긴다', () => {
            logger.warn('가')
            service.save('GET /me')
            logger.warn('가')
            service.save('GET /me')

            expect(messages('2026-12-24')).toEqual(['가', '가'])
        })

        it('날짜나 셀이 바뀌면 다시 적는다', () => {
            warnOnce('가')
            now = new Date('2026-12-25T05:03:21Z')
            warnOnce('가')
            expect(messages('2026-12-25')).toEqual(['가'])

            cradle.logSheet.append({ 날짜: '2026-12-25', 순번: '2', 로그: '[]' })
            warnOnce('가')
            expect(messages('2026-12-25')).toEqual(['가', '가'])
        })

        it('잠금을 기다리는 동안 다른 요청이 적었으면 쓰지 않는다', () => {
            write('첫 로그')
            beforeNextLock(cradle.lock, () => warnOnce('가'))

            warnOnce('가')

            expect(messages('2026-12-24')).toEqual(['가', '첫 로그'])
        })
    })
})
