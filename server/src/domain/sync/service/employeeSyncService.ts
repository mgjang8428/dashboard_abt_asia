import { ConfigError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { SyncLogger } from '../../../common/syncLogger.ts'
import type { AccountResult, AccountSnapshotResult, SyncAccountChange, SyncAccountCommand } from '../../account/dto/accountDto.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type {
    CreateEmployeeCommand,
    EmployeeResult,
    EmployeeSnapshotResult,
    SyncEmployeeCommand,
} from '../../employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import type { EmployeeSyncStatusResult, SyncCountResult, SyncRunResult } from '../dto/syncDto.ts'
import type { RawEmployee, RawRetiredEmployee } from '../entity/rawEmployee.ts'
import type { RawEmployeeRepository } from '../repository/rawEmployeeRepository.ts'
import type { SyncRunService } from './syncRunService.ts'

const SYNC = 'employee'

/** 실패한 실행의 결과를 저장할 때 잠금을 기다리는 시간. 다른 실행이 반영하는 동안에도 기록을 남긴다. */
const FAILED_WAIT_MS = 60_000

/** 저장을 시작한 뒤에 실패했을 때 이유 뒤에 붙이는 안내. */
const PARTIAL_SAVE_NOTICE = '일부만 저장됐을 수 있습니다. 다시 실행해 주세요'

/** 실패한 실행의 건수. */
const NO_COUNTS: SyncCountResult = { inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0 }

/** 새 계정의 권한(일반). */
const DEFAULT_ROLE_ID = 4

/** 같은 사번이 두 명부에 모두 있을 때 직원에 적는 경고. */
const BOTH_LISTS_WARNING = '인사 명부와 퇴사자명부에 모두 있습니다'

/** 로그에 적는 직원 항목 이름. 명부에서 가져와 비교하는 값이다. */
const PROFILE_LABELS = {
    name: '성명',
    corporation: '법인명',
    english_nickname: '영어닉네임',
    team: '팀',
    part: '파트',
    position: '직책',
    job: '직무',
    category: '구분',
    joined_on: '입사일',
} as const

const PROFILE_FIELDS = Object.keys(PROFILE_LABELS) as (keyof typeof PROFILE_LABELS)[]

/** 사번 하나, 곧 한 사람에 대해 비교한 결과. */
interface Subject {
    employee_no: string
    /** 반영할 명부 행. 명부에 없으면 null. */
    row: RawEmployee | null
    /** 이 사번의 삭제되지 않은 직원. */
    actives: EmployeeResult[]
    /** 이 사번의 모든 직원 번호의 계정. */
    accounts: AccountResult[]
    /** 명부 행을 맞출 직원. 새로 추가하면 null. */
    target: EmployeeResult | null
    /** target이 쓸 계정. 새로 만들면 null. */
    account: AccountResult | null
    /** 반영한 뒤 계정의 메일. */
    email: string
    /** 명부의 메일을 쓸 수 없어 저장된 메일을 그대로 둔다. */
    keepsEmail: boolean
    /** 이번에 차단하고 삭제할 계정. */
    removals: AccountResult[]
    /** 실행한 관리자 본인. */
    isSelf: boolean
}

/** 비교한 뒤 저장할 것. */
interface Plan {
    employees: SyncEmployeeCommand
    accounts: SyncAccountCommand
    /** 새 직원의 계정 메일. employees.creates와 같은 순서다. */
    newEmails: string[]
    counts: SyncCountResult
    /** 저장한 뒤 남길 INFO. */
    changes: { key: string, message: string }[]
}

/** 비교에 쓰는 정제 데이터. */
interface Cleaned {
    employees: EmployeeSnapshotResult
    accounts: AccountSnapshotResult
    requester: AccountResult
}

export interface EmployeeSyncServiceDeps {
    rawEmployeeRepository: RawEmployeeRepository
    employeeService: EmployeeService
    accountService: AccountService
    syncRunService: SyncRunService
    syncLogger: SyncLogger
    logger: Logger
    lock: Lock
}

/** RAW의 직원 명부를 `직원`, `직원_계정`에 반영한다. 모두 비교한 뒤 바뀐 것만 직원, 계정 순서로 한 번에 저장한다. */
export class EmployeeSyncService {
    private readonly rawEmployeeRepository: RawEmployeeRepository
    private readonly employeeService: EmployeeService
    private readonly accountService: AccountService
    private readonly syncRunService: SyncRunService
    private readonly syncLogger: SyncLogger
    private readonly logger: Logger
    private readonly lock: Lock

    constructor({
        rawEmployeeRepository, employeeService, accountService, syncRunService, syncLogger, logger, lock,
    }: EmployeeSyncServiceDeps) {
        this.rawEmployeeRepository = rawEmployeeRepository
        this.employeeService = employeeService
        this.accountService = accountService
        this.syncRunService = syncRunService
        this.syncLogger = syncLogger
        this.logger = logger
        this.lock = lock
    }

    /**
     * 동기화를 실행하고 실행 기록과 로그를 저장한다. 동기화가 실패해도 FAILED로 저장하고 반환한다.
     * 시작이나 결과를 저장하지 못하면 에러를 낸다. 시작을 저장하지 못하면 아무것도 반영하지 않는다.
     */
    run(requesterId: number): SyncRunResult {
        const { run_id } = this.syncRunService.start(SYNC)
        let saving = false
        let reflected = false
        try {
            const { rows, retiredRows } = this.readRaw()
            // 반영한 뒤 잠금을 놓으면 다른 실행이 잠금을 잡아 결과를 저장하지 못할 수 있다
            return this.lock.run(() => {
                const counts = this.apply(requesterId, rows, retiredRows, () => {
                    saving = true
                })
                reflected = true
                return this.finishRun(run_id, 'SUCCESS', counts, '')
            })
        } catch (error) {
            // 반영을 마친 뒤의 에러는 결과를 저장하지 못한 것이므로 실패로 다시 적지 않는다
            if (reflected) {
                throw error
            }
            const message = this.syncLogger.record(SYNC, error, saving ? PARTIAL_SAVE_NOTICE : '')
            return this.finishRun(run_id, 'FAILED', NO_COUNTS, message, FAILED_WAIT_MS)
        }
    }

    /** 인사 명부와 `직원`의 직원 수, 최근 동기화를 찾는다. 명부를 읽지 못해도 나머지는 반환한다. */
    findStatus(): EmployeeSyncStatusResult {
        const cleaned = this.employeeService.findAll().filter((employee) => !employee.is_custom).length
        return { raw: this.countRoster(), cleaned: { count: cleaned }, ...this.syncRunService.findLast(SYNC) }
    }

    /** 명부와 퇴사자명부를 읽는다. 잠금 밖에서 부른다. */
    private readRaw() {
        return { rows: this.rawEmployeeRepository.findAll(), retiredRows: this.rawEmployeeRepository.findAllRetired() }
    }

    /** 요청한 관리자를 다시 확인하고 비교해 저장한다. 잠금 안에서 부른다. 저장을 시작하기 직전에 onSave를 부른다. */
    private apply(
        requesterId: number, rows: readonly RawEmployee[], retiredRows: readonly RawRetiredEmployee[], onSave: () => void,
    ): SyncCountResult {
        const accounts = this.accountService.findAllForSync(requesterId)
        const requester = accounts.accounts.find((account) => account.account_id === requesterId && account.deleted_at === '')!
        const cleaned = { employees: this.employeeService.findAllForSync(), accounts, requester }
        const plan = this.plan(rows, retiredRows, cleaned)
        onSave()
        this.save(plan)
        return plan.counts
    }

    /** 모은 로그와 결과를 저장한다. 저장하지 못해도 시스템 로그의 결과 한 줄은 남긴다. */
    private finishRun(
        run_id: number, result: 'SUCCESS' | 'FAILED', counts: SyncCountResult, message: string, waitMs?: number,
    ): SyncRunResult {
        try {
            return this.syncRunService.finish({ run_id, result, ...counts, message, logs: this.syncLogger.take() }, waitMs)
        } finally {
            this.logResult(result, counts)
        }
    }

    /** 인사 명부의 직원 수(사번이 있는 행을 사번 기준으로 중복 없이)와, 행 수가 그보다 많은 이유별 행 수. */
    private countRoster(): EmployeeSyncStatusResult['raw'] {
        try {
            const rows = this.rawEmployeeRepository.findAll()
            const employeeNos = rows.map((row) => row.employee_no).filter((employeeNo) => employeeNo !== '')
            const count = new Set(employeeNos).size
            return {
                count,
                row_count: rows.length,
                duplicate_count: employeeNos.length - count,
                no_employee_no_count: rows.length - employeeNos.length,
                message: null,
            }
        } catch (error) {
            if (error instanceof ConfigError) {
                return this.unreadRoster(error.message)
            }
            console.error(error instanceof Error ? (error.stack ?? String(error)) : String(error))
            return this.unreadRoster('RAW 시트를 읽지 못했습니다')
        }
    }

    private unreadRoster(message: string): EmployeeSyncStatusResult['raw'] {
        return { count: null, row_count: null, duplicate_count: null, no_employee_no_count: null, message }
    }

    /** 시스템 로그에 결과와 건수 한 줄을 남긴다. 사번, 성명, 메일은 적지 않는다. */
    private logResult(result: 'SUCCESS' | 'FAILED', { inserted, updated, deleted, restored, skipped, duplicated }: SyncCountResult): void {
        const summary = `추가 ${inserted}, 수정 ${updated}, 삭제 ${deleted}, 복구 ${restored}, 건너뜀 ${skipped}, 중복 ${duplicated}`
        if (result === 'SUCCESS') {
            this.logger.info(`직원 동기화 성공: ${summary}`)
        } else {
            this.logger.warn(`직원 동기화 실패: ${summary}`)
        }
    }

    private plan(rows: readonly RawEmployee[], retiredRows: readonly RawRetiredEmployee[], cleaned: Cleaned): Plan {
        const plan: Plan = {
            employees: { creates: [], changes: [] },
            accounts: { creates: [], changes: [] },
            newEmails: [],
            counts: { inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0 },
            changes: [],
        }
        this.warnInvalidRows(cleaned)
        const retired = this.toRetiredNos(retiredRows)
        const { selected, rosterNos } = this.selectRows(rows, plan.counts)
        for (const employeeNo of rosterNos) {
            if (retired.has(employeeNo)) {
                this.syncLogger.warn(SYNC, BOTH_LISTS_WARNING, employeeNo)
            }
        }

        const subjects = this.toSubjects(selected, rosterNos, cleaned)
        const skipped = this.findSkipped(subjects, cleaned)
        this.skipConflicts(subjects, skipped, rows, cleaned)
        for (const subject of subjects) {
            const reason = skipped.get(subject)
            if (reason !== undefined) {
                this.warnSkipped(subject, reason, plan.counts)
            } else if (subject.row) {
                this.planRow(subject, subject.row, retired.has(subject.employee_no), plan)
            } else {
                this.planMissing(subject, retired.has(subject.employee_no), plan)
            }
        }
        return plan
    }

    /** 퇴사자명부의 사번. */
    private toRetiredNos(rows: readonly RawRetiredEmployee[]): Set<string> {
        for (const { row_number, employee_no } of rows) {
            if (employee_no === '') {
                this.syncLogger.warn(SYNC, `퇴사자명부 ${row_number}행: 사번이 없습니다`)
            }
        }
        return new Set(rows.map((row) => row.employee_no).filter((employeeNo) => employeeNo !== ''))
    }

    /** 사번마다 반영할 행을 고른다. rosterNos는 고르지 못한 사번까지 포함한 명부의 모든 사번이다. */
    private selectRows(rows: readonly RawEmployee[], counts: SyncCountResult) {
        const groups = new Map<string, RawEmployee[]>()
        for (const row of rows) {
            if (row.employee_no === '') {
                counts.skipped += 1
                this.syncLogger.warn(SYNC, `인사 명부 ${row.row_number}행: 사번이 없습니다 (성명: ${row.name}, 법인명: ${row.corporation})`)
                continue
            }
            const group = groups.get(row.employee_no)
            if (group) {
                group.push(row)
            } else {
                groups.set(row.employee_no, [row])
            }
        }

        const selected: RawEmployee[] = []
        for (const [employeeNo, group] of groups) {
            const withEmail = group.length === 1 ? group : group.filter((row) => row.email !== '')
            if (withEmail.length === 1) {
                selected.push(withEmail[0])
                counts.duplicated += group.length - 1
                continue
            }
            counts.skipped += group.length
            for (const { row_number } of group) {
                this.syncLogger.warn(SYNC, `인사 명부 ${row_number}행: 같은 사번에서 메일이 있는 행을 하나로 정할 수 없습니다`, employeeNo)
            }
        }
        return { selected, rosterNos: new Set(groups.keys()) }
    }

    /** 반영할 명부 행과, 명부에 없지만 삭제할 것이 남은 직원을 사람 단위로 모은다. */
    private toSubjects(selected: readonly RawEmployee[], rosterNos: ReadonlySet<string>, cleaned: Cleaned): Subject[] {
        const employees = this.groupBy(cleaned.employees.employees.filter((employee) => !employee.is_custom), (employee) => employee.employee_no)
        const accounts = this.groupBy(cleaned.accounts.accounts, (account) => account.employee_id)
        const toSubject = (employeeNo: string, row: RawEmployee | null): Subject => {
            const same = employees.get(employeeNo) ?? []
            const actives = same.filter((employee) => employee.deleted_at === '')
            const owned = same.flatMap((employee) => accounts.get(employee.employee_id) ?? [])
            const target = row ? actives[0] ?? this.latest(same, (employee) => employee.employee_id) : null
            const targetAccounts = target ? accounts.get(target.employee_id) ?? [] : []
            const account = targetAccounts.find((candidate) => candidate.deleted_at === '')
                ?? this.latest(targetAccounts, (candidate) => candidate.account_id)
            const email = row ? this.accountService.toValidEmail(row.email) : null
            const { requester } = cleaned
            return {
                employee_no: employeeNo,
                row,
                actives,
                accounts: owned,
                target,
                account,
                email: email ?? account?.email ?? '',
                keepsEmail: email === null && account !== null,
                // 명부에 있으면 삭제된 직원에 남은 계정만, 없으면 이 사람의 모든 유효한 계정을 삭제한다
                removals: owned.filter((candidate) => candidate.deleted_at === '' && candidate.account_id !== requester.account_id
                    && (!row || (candidate.employee_id !== target?.employee_id && !actives.some((employee) => employee.employee_id === candidate.employee_id)))),
                isSelf: same.some((employee) => employee.employee_id === requester.employee_id),
            }
        }

        const missing = [...employees.keys()].filter((employeeNo) => !rosterNos.has(employeeNo))
            .map((employeeNo) => toSubject(employeeNo, null))
            .filter((subject) => subject.actives.length > 0 || subject.removals.length > 0)
        return [...selected.map((row) => toSubject(row.employee_no, row)), ...missing]
    }

    /** 다른 행의 반영 여부와 상관없이 건너뛰어야 하는 사람과 이유. */
    private findSkipped(subjects: readonly Subject[], { employees, accounts, requester }: Cleaned): Map<Subject, string> {
        const invalidEmployeeNos = new Set(employees.invalid_rows.map((row) => row.employee_no))
        const invalidOwnerIds = new Set(accounts.invalid_rows.map((row) => row.employee_id))
        const invalidEmails = new Set(accounts.invalid_rows.map((row) => row.email).filter((email) => email !== ''))
        const employeeIds = this.groupBy(employees.employees, (employee) => employee.employee_id)
        // 읽을 수 없는 행도 계정_id가 같으면 저장할 때 덮어쓰거나 덮어써진다
        const accountIds = this.groupBy([...accounts.accounts, ...accounts.invalid_rows], (row) => row.account_id)
        const sameNo = this.groupBy(employees.employees.filter((employee) => !employee.is_custom), (employee) => employee.employee_no)

        const reasonOf = (subject: Subject): string | null => {
            const { row, actives, target } = subject
            const ids = (sameNo.get(subject.employee_no) ?? []).map((employee) => employee.employee_id)
            if (invalidEmployeeNos.has(subject.employee_no)) {
                return '직원 탭에 번호가 잘못된 행이 있습니다'
            }
            // 번호가 같은 행이 둘이면 저장할 때 다른 행을 덮어쓴다
            if (ids.some((id) => employeeIds.get(id)!.length > 1)
                || subject.accounts.some((account) => accountIds.get(account.account_id)!.length > 1)) {
                return '직원_id나 계정_id가 겹치는 행이 있습니다'
            }
            const emails = [subject.email, ...subject.accounts.map((account) => account.email)]
            const rawEmail = row?.email.toLowerCase() ?? ''
            if (ids.some((id) => invalidOwnerIds.has(id)) || [rawEmail, ...emails].some((email) => invalidEmails.has(email))) {
                return '직원_계정 탭에 번호가 잘못된 행이 있습니다'
            }
            const hasAccount = actives.length > 0
                ? subject.accounts.some((account) => account.deleted_at === '' && actives.some((employee) => employee.employee_id === account.employee_id))
                : subject.accounts.length > 0
            if (invalidOwnerIds.has(null) && ids.length > 0 && !hasAccount) {
                return '직원_계정 탭에 누구의 것인지 알 수 없는 행이 있습니다'
            }
            if (!row) {
                return null
            }
            if (actives.length > 1) {
                return '삭제되지 않은 직원이 둘 이상입니다'
            }
            if (subject.accounts.filter((account) => account.employee_id === target?.employee_id && account.deleted_at === '').length > 1) {
                return '삭제되지 않은 계정이 둘 이상입니다'
            }
            // 본인의 계정은 지우지 않으므로, 다른 직원 행에 맞추면 본인의 계정이 둘이 된다
            if (subject.isSelf && target?.employee_id !== requester.employee_id) {
                return '실행한 관리자 본인의 계정이 다른 직원 행에 연결돼 있습니다'
            }
            if (row.name === '') {
                return '성명이 없습니다'
            }
            if (!subject.account && subject.email === '') {
                return '메일이 없거나 형식이 잘못됐습니다'
            }
            return null
        }

        return new Map(subjects.flatMap((subject) => {
            const reason = reasonOf(subject)
            return reason === null ? [] : [[subject, reason] as const]
        }))
    }

    /**
     * 메일이나 sub가 겹치는 사람을 skipped에 더한다. 메일은 이번 실행을 반영한 뒤의 것으로 비교해 맞바꾼 메일은 겹침이 아니다.
     * 건너뛴 사람의 계정은 저장된 메일 그대로 남아 다른 사람의 판단이 달라지므로, 더 겹치는 사람이 없을 때까지 다시 본다. 겹치는 사람은 한 번에 함께 건너뛰어 행 순서는 결과를 바꾸지 않는다.
     * 복구를 건너뛰면 그 계정은 유효하지 않으므로, 복구할 사람의 겹침부터 건너뛴다.
     * 복구할 사람끼리 연쇄로 겹치면 함께 건너뛰므로, 앞사람이 빠져 겹치지 않게 되는 사람도 건너뛸 수 있다.
     */
    private skipConflicts(
        subjects: readonly Subject[], skipped: Map<Subject, string>, rows: readonly RawEmployee[], { employees, accounts }: Cleaned,
    ): void {
        // 임의 사용자가 동기화보다 우선하므로, 그 계정과 겹치면 이유를 따로 알린다
        const customIds = new Set(employees.employees.filter((employee) => employee.is_custom && employee.deleted_at === '')
            .map((employee) => employee.employee_id))
        const rosterEmails = this.groupBy(rows.filter((row) => row.employee_no !== ''), (row) => row.email.toLowerCase())
        const restores = (subject: Subject) => subject.row !== null && !!subject.account && subject.account.deleted_at !== ''

        for (;;) {
            const remaining = subjects.filter((subject) => !skipped.has(subject))
            const removed = new Set(remaining.filter((subject) => !(subject.isSelf && !subject.row))
                .flatMap((subject) => subject.removals.map((account) => account.account_id)))
            // 반영한 뒤에도 유효하거나 이번에 되살릴 계정
            const valid = [
                ...accounts.accounts.filter((account) => account.deleted_at === '' && !removed.has(account.account_id)),
                ...remaining.filter(restores).map((subject) => subject.account!),
            ]
            // 반영할 사람의 계정은 바뀔 메일로, 그 밖의 계정은 저장된 메일로 본다
            const nextEmails = new Map(remaining.flatMap((subject): [AccountResult, string][] =>
                subject.row && subject.account ? [[subject.account, subject.email]] : []))
            const byEmail = this.groupBy(valid, (account) => nextEmails.get(account) ?? account.email)
            const bySub = this.groupBy(valid, (account) => account.sub)

            const conflicts = remaining.flatMap((subject): [Subject, string][] => {
                if (!subject.row) {
                    return []
                }
                const own = new Set(subject.accounts.map((account) => account.employee_id))
                if (subject.target) {
                    own.add(subject.target.employee_id)
                }
                const { email, account } = subject
                if (email !== '') {
                    const others = (byEmail.get(email) ?? []).filter((other) => !own.has(other.employee_id))
                    if (others.some((other) => customIds.has(other.employee_id))) {
                        return [[subject, '임의 사용자의 메일과 겹칩니다']]
                    }
                    if (others.length > 0 || (rosterEmails.get(email) ?? []).some((row) => row.employee_no !== subject.employee_no)) {
                        return [[subject, '메일이 다른 사람의 메일과 겹칩니다']]
                    }
                }
                if (restores(subject) && account!.sub !== ''
                    && bySub.get(account!.sub)!.some((other) => other.account_id !== account!.account_id)) {
                    return [[subject, '복구할 계정의 sub를 다른 계정이 쓰고 있습니다']]
                }
                return []
            })
            if (conflicts.length === 0) {
                return
            }
            const restoreConflicts = conflicts.filter(([subject]) => restores(subject))
            for (const [subject, reason] of restoreConflicts.length > 0 ? restoreConflicts : conflicts) {
                skipped.set(subject, reason)
            }
        }
    }

    /** 명부에 있는 사람의 추가, 수정, 복구를 담는다. */
    private planRow(subject: Subject, row: RawEmployee, isRetired: boolean, plan: Plan): void {
        const { employee_no, target, account, email, isSelf } = subject
        const profile = this.toProfile(row)
        const sync_warning = isRetired ? BOTH_LISTS_WARNING : ''
        if (subject.keepsEmail) {
            this.syncLogger.warn(SYNC, `인사 명부 ${row.row_number}행: 메일이 없거나 형식이 잘못돼 저장된 메일을 그대로 둡니다`, employee_no)
        }
        this.planRemovals(subject, plan)

        if (!target) {
            plan.employees.creates.push({ ...profile, sync_warning })
            plan.newEmails.push(email)
            plan.counts.inserted += 1
            plan.changes.push({ key: employee_no, message: '추가' })
            return
        }

        const restoresEmployee = target.deleted_at !== ''
        const changed: string[] = PROFILE_FIELDS.filter((field) => target[field] !== profile[field]).map((field) => PROFILE_LABELS[field])
        if (target.sync_warning !== sync_warning) {
            changed.push('동기화_경고')
        }
        if (restoresEmployee || changed.length > 0) {
            plan.employees.changes.push({
                employee_id: target.employee_id, action: restoresEmployee ? 'RESTORE' : 'UPDATE', profile, sync_warning,
            })
        }

        if (!account) {
            plan.accounts.creates.push({ employee_id: target.employee_id, email, role_id: DEFAULT_ROLE_ID, status: 'BLOCKED' })
            changed.push('계정 추가')
        } else {
            const restoresAccount = account.deleted_at !== ''
            const change: SyncAccountChange = {
                account_id: account.account_id,
                action: restoresAccount ? 'RESTORE' : 'UPDATE',
                block: (restoresEmployee || restoresAccount) && !isSelf && (restoresAccount || account.status !== 'BLOCKED'),
                ...(email !== account.email && { email }),
            }
            if (restoresAccount) {
                changed.push('계정 복구')
            }
            if (change.email !== undefined) {
                changed.push('이메일')
            }
            if (change.block && !restoresAccount) {
                changed.push('상태')
            }
            if (restoresAccount || change.block || change.email !== undefined) {
                plan.accounts.changes.push(change)
            }
        }
        if (subject.removals.length > 0) {
            changed.push('계정 삭제')
        }

        if (restoresEmployee) {
            plan.counts.restored += 1
            plan.changes.push({ key: employee_no, message: '복구' })
        } else if (changed.length > 0) {
            plan.counts.updated += 1
            plan.changes.push({ key: employee_no, message: `수정: ${changed.join(', ')}` })
        }
    }

    /** 명부에 없는 사람의 삭제를 담는다. 실행한 관리자 본인은 경고만 비운다. */
    private planMissing(subject: Subject, isRetired: boolean, plan: Plan): void {
        const { employee_no, actives, isSelf } = subject
        if (isSelf) {
            if (actives.length === 0) {
                return
            }
            this.syncLogger.warn(SYNC, '인사 명부에 없지만 실행한 관리자 본인이라 삭제하거나 차단하지 않습니다', employee_no)
            const warned = actives.filter((employee) => employee.sync_warning !== '')
            for (const { employee_id } of warned) {
                plan.employees.changes.push({ employee_id, action: 'UPDATE', sync_warning: '' })
            }
            if (warned.length > 0) {
                plan.counts.updated += 1
                plan.changes.push({ key: employee_no, message: '수정: 동기화_경고' })
            }
            return
        }
        for (const { employee_id } of actives) {
            plan.employees.changes.push({ employee_id, action: 'DELETE', sync_warning: '' })
        }
        this.planRemovals(subject, plan)
        if (actives.length > 0) {
            plan.counts.deleted += 1
            plan.changes.push({ key: employee_no, message: `삭제: ${isRetired ? '퇴사자명부에 있음' : '두 명부에 모두 없음'}` })
        } else {
            plan.counts.updated += 1
            plan.changes.push({ key: employee_no, message: '수정: 계정 삭제' })
        }
    }

    private planRemovals({ removals }: Subject, plan: Plan): void {
        for (const { account_id } of removals) {
            plan.accounts.changes.push({ account_id, action: 'DELETE', block: true })
        }
    }

    /** 직원을 저장해 새 번호를 받은 뒤 계정을 저장한다. */
    private save({ employees, accounts, newEmails, changes }: Plan): void {
        const inserted = this.employeeService.syncAll(employees)
        this.accountService.syncAll({
            creates: [
                ...inserted.map(({ employee_id }, index) => ({
                    employee_id, email: newEmails[index], role_id: DEFAULT_ROLE_ID, status: 'BLOCKED' as const,
                })),
                ...accounts.creates,
            ],
            changes: accounts.changes,
        })
        for (const { key, message } of changes) {
            this.syncLogger.info(SYNC, message, key)
        }
    }

    private warnInvalidRows({ employees, accounts }: Cleaned): void {
        for (const { sheet_name, row_number, column } of [...employees.invalid_rows, ...accounts.invalid_rows]) {
            this.syncLogger.warn(SYNC, `'${sheet_name}' 탭 ${row_number}행: ${column} 값이 숫자가 아닙니다`)
        }
    }

    private warnSkipped({ employee_no, row }: Subject, reason: string, counts: SyncCountResult): void {
        if (row) {
            counts.skipped += 1
        }
        this.syncLogger.warn(SYNC, row ? `인사 명부 ${row.row_number}행: ${reason}` : reason, employee_no)
    }

    private toProfile(row: RawEmployee): CreateEmployeeCommand {
        return {
            employee_no: row.employee_no,
            name: row.name,
            corporation: row.corporation,
            english_nickname: row.english_nickname,
            team: row.team,
            part: row.part,
            position: row.position,
            job: row.job,
            category: row.category,
            joined_on: row.joined_on,
        }
    }

    /** 번호가 가장 큰 것. 없으면 null. */
    private latest<T>(items: readonly T[], numOf: (item: T) => number): T | null {
        return items.reduce<T | null>((latest, item) => (latest === null || numOf(item) > numOf(latest) ? item : latest), null)
    }

    private groupBy<K, T>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
        const groups = new Map<K, T[]>()
        for (const item of items) {
            const group = groups.get(keyOf(item))
            if (group) {
                group.push(item)
            } else {
                groups.set(keyOf(item), [item])
            }
        }
        return groups
    }
}
