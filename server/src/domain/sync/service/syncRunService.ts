import { formatDateTime } from '../../../common/dateTime.ts'
import { ConfigError, DomainError, LockTimeoutError, type SyncName } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import { toSyncLogResult, toSyncRunResult, type FinishSyncCommand, type SyncLogResult, type SyncRunResult } from '../dto/syncDto.ts'
import { SyncLog } from '../entity/syncLog.ts'
import { SyncRun } from '../entity/syncRun.ts'
import type { SyncLogRepository } from '../repository/syncLogRepository.ts'
import type { SyncRunRepository } from '../repository/syncRunRepository.ts'

/** 최근 실행으로 보여주는 수. */
const RECENT_COUNT = 50

export interface SyncRunServiceDeps {
    syncRunRepository: SyncRunRepository
    syncLogRepository: SyncLogRepository
    lock: Lock
    now: () => Date
}

/** 동기화 실행 기록과 로그. */
export class SyncRunService {
    private readonly syncRunRepository: SyncRunRepository
    private readonly syncLogRepository: SyncLogRepository
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ syncRunRepository, syncLogRepository, lock, now }: SyncRunServiceDeps) {
        this.syncRunRepository = syncRunRepository
        this.syncLogRepository = syncLogRepository
        this.lock = lock
        this.now = now
    }

    /**
     * 실행 중으로 저장한다. 끝난 뒤 로그를 저장할 수 없으면 저장하지 않고 에러를 낸다.
     * 잠금을 얻지 못하면 저장하지 않고 DomainError를 낸다.
     */
    start(sync: SyncName): SyncRunResult {
        this.syncLogRepository.assertWritable()
        try {
            return this.lock.run(() => this.toResult(this.syncRunRepository.insert(SyncRun.create(sync, this.timestamp()))))
        } catch (error) {
            if (error instanceof LockTimeoutError) {
                throw new DomainError(error.message)
            }
            throw error
        }
    }

    /** 최근 실행을 최신순으로 찾는다. */
    findRecent(): SyncRunResult[] {
        return this.syncRunRepository.findAll().slice(0, RECENT_COUNT).map((run) => this.toResult(run))
    }

    /** 가장 최근 실행과, 마지막으로 성공한 실행이 끝난 시각. 없으면 null. */
    findLast(sync: SyncName): { last_run: SyncRunResult | null, last_success_at: string | null } {
        const runs = this.syncRunRepository.findAll().filter((run) => run.sync === sync)
        return {
            last_run: runs.length > 0 ? this.toResult(runs[0]) : null,
            last_success_at: runs.find((run) => run.result === 'SUCCESS')?.finished_at ?? null,
        }
    }

    /** 실행의 로그를 남긴 순서대로 찾는다. */
    findLogs(runId: number): SyncLogResult[] {
        return this.syncLogRepository.findByRunId(runId).map(toSyncLogResult)
    }

    /**
     * 로그를 저장한 뒤 결과를 저장한다. 로그를 저장하지 못하면 결과도 저장하지 않아 실행 중으로 남는다.
     * waitMs는 잠금을 기다리는 시간이다. 넘기지 않으면 잠금의 기본값이다.
     */
    finish({ run_id, result, message, logs, ...counts }: FinishSyncCommand, waitMs?: number): SyncRunResult {
        return this.lock.run(() => {
            this.syncLogRepository.insertAll(logs.map((log) => new SyncLog({ ...log, run_id })))
            const run = this.syncRunRepository.findById(run_id)
            if (!run) {
                throw new ConfigError(`'동기화_실행' 탭에 ${run_id}번 실행이 없습니다`)
            }
            run.finish(result, counts, message, this.timestamp())
            this.syncRunRepository.update(run)
            return this.toResult(run)
        }, waitMs)
    }

    private toResult(run: SyncRun): SyncRunResult {
        return toSyncRunResult(run, this.now())
    }

    /** 현재 시각 문자열. */
    private timestamp(): string {
        return formatDateTime(this.now())
    }
}
