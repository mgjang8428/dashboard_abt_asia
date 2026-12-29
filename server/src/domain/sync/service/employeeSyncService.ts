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
import type { EmployeeSyncStatusResult, RosterCountResult, SyncCountResult, SyncRunResult } from '../dto/syncDto.ts'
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
const DEFAULT_ROLE_ID = 3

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
    /** 메일이 같은 임의 사용자를 이 사람의 직원으로 채운다. target과 account는 임의 사용자의 것이다. */
    linksCustom: boolean
}

/** 로그로 남길 한 줄. */
interface Note {
    key: string
    message: string
}

/** 비교한 뒤 저장할 것. 실행과 사전 비교가 함께 쓴다. */
interface Plan {
    employees: SyncEmployeeCommand
    accounts: SyncAccountCommand
    /** 새 직원의 계정 메일. employees.creates와 같은 순서다. */
    newEmails: string[]
    counts: SyncCountResult
    /** 저장한 뒤 남길 INFO. */
    changes: Note[]
    /** 저장하기 전에 남길 WARN. */
    warnings: Note[]
    /** 인사 명부를 센 수. */
    roster: RosterCountResult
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

    /**
     * 요청한 관리자가 지금 동기화하면 어떻게 되는지 저장하지 않고 비교하고, `직원`의 직원 수와 최근 동기화를 함께 찾는다.
     * 잠금을 잡지 않고 로그를 남기지 않는다. 명부를 읽지 못해도 나머지는 반환한다.
     */
    findStatus(requesterId: number): EmployeeSyncStatusResult {
        const employees = this.employeeService.findAllForSync()
        const count = employees.employees.filter((employee) => !employee.is_custom && employee.deleted_at === '').length
        return { ...this.compare(requesterId, employees), cleaned: { count }, ...this.syncRunService.findLast(SYNC) }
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
        const cleaned = this.toCleaned(requesterId, this.employeeService.findAllForSync(), accounts)
        const plan = this.plan(rows, retiredRows, cleaned)
        // 저장이 실패해도 WARN은 남도록 먼저 남긴다
        for (const { key, message } of plan.warnings) {
            this.syncLogger.warn(SYNC, message, key)
        }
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

    /** 두 명부를 읽어 실제 동기화와 같은 방법으로 비교한다. 명부를 읽지 못하면 이유만 반환한다. */
    private compare(requesterId: number, employees: EmployeeSnapshotResult): Pick<EmployeeSyncStatusResult, 'raw' | 'pending'> {
        let source
        try {
            source = this.readRaw()
        } catch (error) {
            if (error instanceof ConfigError) {
                return this.unreadRoster(error.message)
            }
            console.error(error instanceof Error ? (error.stack ?? String(error)) : String(error))
            return this.unreadRoster('RAW 시트를 읽지 못했습니다')
        }
        const cleaned = this.toCleaned(requesterId, employees, this.accountService.findAllForPreview())
        const { roster, counts: { inserted, updated, deleted, restored } } = this.plan(source.rows, source.retiredRows, cleaned)
        return { raw: { ...roster, message: null }, pending: { inserted, updated, deleted, restored } }
    }

    private unreadRoster(message: string): Pick<EmployeeSyncStatusResult, 'raw' | 'pending'> {
        return {
            raw: { count: null, row_count: null, duplicate_count: null, no_employee_no_count: null, skipped_count: null, message },
            pending: null,
        }
    }

    private toCleaned(requesterId: number, employees: EmployeeSnapshotResult, accounts: AccountSnapshotResult): Cleaned {
        const requester = accounts.accounts.find((account) => account.account_id === requesterId && account.deleted_at === '')!
        return { employees, accounts, requester }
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

    /** 명부와 정제 데이터를 비교한다. 시트에 쓰거나 로그를 남기지 않고, 남길 내용은 결과에 담는다. */
    private plan(rows: readonly RawEmployee[], retiredRows: readonly RawRetiredEmployee[], cleaned: Cleaned): Plan {
        const plan: Plan = {
            employees: { creates: [], changes: [] },
            accounts: { creates: [], changes: [] },
            newEmails: [],
            counts: { inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0 },
            changes: [],
            warnings: [],
            roster: { count: 0, row_count: 0, duplicate_count: 0, no_employee_no_count: 0, skipped_count: 0 },
        }
        this.warnInvalidRows(cleaned, plan)
        const retired = this.toRetiredNos(retiredRows, plan)
        const { selected, groups } = this.selectRows(rows, plan)
        const rosterNos = new Set(groups.keys())
        for (const employeeNo of rosterNos) {
            if (retired.has(employeeNo)) {
                plan.warnings.push({ key: employeeNo, message: BOTH_LISTS_WARNING })
            }
        }

        const subjects = this.toSubjects(selected, rosterNos, cleaned)
        const unlinkable = this.linkCustomUsers(subjects, rows, cleaned)
        const skipped = this.findSkipped(subjects, cleaned)
        this.skipConflicts(subjects, skipped, rows, cleaned, unlinkable)
        for (const subject of subjects) {
            const reason = skipped.get(subject)
            if (reason !== undefined) {
                this.warnSkipped(subject, reason, plan)
            } else if (subject.row) {
                this.planRow(subject, subject.row, retired.has(subject.employee_no), plan)
            } else {
                this.planMissing(subject, retired.has(subject.employee_no), plan)
            }
        }
        plan.roster = this.countRoster(rows, groups, subjects, skipped, cleaned)
        return plan
    }

    /**
     * 직원 수는 반영할 사람과, 건너뛰지만 이미 `직원`에 삭제되지 않은 채 있는 사람을 센다.
     * 건너뛴 행 수는 그 밖의 사람의 행이고, 행을 하나로 정했으면 1, 정하지 못했으면 그 사번의 모든 행이다.
     */
    private countRoster(
        rows: readonly RawEmployee[], groups: ReadonlyMap<string, RawEmployee[]>, subjects: readonly Subject[],
        skipped: ReadonlyMap<Subject, string>, { employees }: Cleaned,
    ): RosterCountResult {
        const activeNos = new Set(employees.employees.filter((employee) => !employee.is_custom && employee.deleted_at === '')
            .map((employee) => employee.employee_no))
        const selected = new Map(subjects.filter((subject) => subject.row).map((subject) => [subject.employee_no, subject]))
        let count = 0
        let skippedCount = 0
        let numberedCount = 0
        for (const [employeeNo, group] of groups) {
            numberedCount += group.length
            const subject = selected.get(employeeNo)
            if ((subject && !skipped.has(subject)) || activeNos.has(employeeNo)) {
                count += 1
            } else {
                skippedCount += subject ? 1 : group.length
            }
        }
        return {
            count,
            row_count: rows.length,
            duplicate_count: numberedCount - count - skippedCount,
            no_employee_no_count: rows.length - numberedCount,
            skipped_count: skippedCount,
        }
    }

    /** 퇴사자명부의 사번. */
    private toRetiredNos(rows: readonly RawRetiredEmployee[], { warnings }: Plan): Set<string> {
        for (const { row_number, employee_no } of rows) {
            if (employee_no === '') {
                warnings.push({ key: '', message: `퇴사자명부 ${row_number}행: 사번이 없습니다` })
            }
        }
        return new Set(rows.map((row) => row.employee_no).filter((employeeNo) => employeeNo !== ''))
    }

    /** 사번마다 반영할 행을 고른다. groups는 고르지 못한 사번까지 포함한 명부의 모든 사번과 그 행이다. */
    private selectRows(rows: readonly RawEmployee[], { counts, warnings }: Plan) {
        const groups = new Map<string, RawEmployee[]>()
        for (const row of rows) {
            if (row.employee_no === '') {
                counts.skipped += 1
                warnings.push({ key: '', message: `인사 명부 ${row.row_number}행: 사번이 없습니다 (성명: ${row.name}, 법인명: ${row.corporation})` })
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
                warnings.push({ key: employeeNo, message: `인사 명부 ${row_number}행: 같은 사번에서 메일이 있는 행을 하나로 정할 수 없습니다` })
            }
        }
        return { selected, groups }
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
                linksCustom: false,
            }
        }

        const missing = [...employees.keys()].filter((employeeNo) => !rosterNos.has(employeeNo))
            .map((employeeNo) => toSubject(employeeNo, null))
            .filter((subject) => subject.actives.length > 0 || subject.removals.length > 0)
        return [...selected.map((row) => toSubject(row.employee_no, row)), ...missing]
    }

    /**
     * 명부의 메일이 임의 사용자의 메일과 같으면 새 직원을 만들지 않고 그 사람을 채울 대상으로 바꾼다.
     * 다른 사람의 데이터가 섞일 수 있으면 바꾸지 않고 이유를 반환한다. 그런 사람은 메일이 겹쳐 건너뛴다.
     */
    private linkCustomUsers(
        subjects: readonly Subject[], rows: readonly RawEmployee[], { employees, accounts }: Cleaned,
    ): Map<Subject, string> {
        const customs = new Map(employees.employees.filter((employee) => employee.is_custom && employee.deleted_at === '')
            .map((employee) => [employee.employee_id, employee]))
        const employeeIds = this.groupBy(employees.employees, (employee) => employee.employee_id)
        const accountIds = this.groupBy([...accounts.accounts, ...accounts.invalid_rows], (row) => row.account_id)
        const activeAccounts = accounts.accounts.filter((account) => account.deleted_at === '')
        const rosterEmails = this.groupBy(rows.filter((row) => row.employee_no !== ''), (row) => row.email.toLowerCase())

        const reasonOf = (subject: Subject, row: RawEmployee, matches: readonly AccountResult[]): string | null => {
            if (this.hasEmployee(employees, subject.employee_no)) {
                return subject.actives.length > 0 ? '같은 사번의 직원이 있음' : '같은 사번의 삭제된 직원이 있음'
            }
            const [{ employee_id, account_id }] = matches
            const owned = activeAccounts.filter((account) => account.employee_id === employee_id)
            if (matches.length > 1 || owned.length > 1) {
                return '유효한 계정이 둘 이상'
            }
            if (employeeIds.get(employee_id)!.length > 1 || accountIds.get(account_id)!.length > 1
                || accounts.invalid_rows.some((invalid) => invalid.employee_id === employee_id || invalid.email === subject.email)) {
                return '번호가 잘못되거나 겹치는 행이 있음'
            }
            if (owned[0].is_admin) {
                return '임의 사용자가 관리자임'
            }
            const { name } = customs.get(employee_id)!
            if (name.trim() !== '' && name.trim() !== row.name.trim()) {
                return '성명이 다름'
            }
            if ((rosterEmails.get(subject.email) ?? []).some((other) => other.employee_no !== subject.employee_no)) {
                return '명부의 두 사번이 같은 메일'
            }
            return null
        }

        const unlinkable = new Map<Subject, string>()
        for (const subject of subjects) {
            // 메일이 빈 행끼리는 같은 사람인지 알 수 없다
            if (subject.email === '') {
                continue
            }
            const matches = activeAccounts.filter((account) => account.email === subject.email && customs.has(account.employee_id))
            if (!subject.row || matches.length === 0) {
                continue
            }
            const reason = reasonOf(subject, subject.row, matches)
            if (reason !== null) {
                unlinkable.set(subject, reason)
                continue
            }
            const [account] = matches
            subject.target = customs.get(account.employee_id)!
            subject.account = account
            subject.accounts = [account]
            subject.linksCustom = true
        }
        return unlinkable
    }

    /** 삭제된 직원까지 포함해 이 사번의 직원이 있는지 확인한다. */
    private hasEmployee({ employees }: EmployeeSnapshotResult, employeeNo: string): boolean {
        return employees.some((employee) => employee.employee_no === employeeNo)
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
        unlinkable: ReadonlyMap<Subject, string>,
    ): void {
        // 채울 수 없는 임의 사용자는 동기화보다 우선하므로, 그 계정과 겹치면 이유를 따로 알린다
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
                        const reason = unlinkable.get(subject)
                        return [[subject, `임의 사용자의 메일과 겹칩니다${reason === undefined ? '' : ` (${reason})`}`]]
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
            plan.warnings.push({ key: employee_no, message: `인사 명부 ${row.row_number}행: 메일이 없거나 형식이 잘못돼 저장된 메일을 그대로 둡니다` })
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
        // 사번은 비교하는 항목이 아니므로, 임의 사용자를 채울 때는 그것만으로도 바꾼 것으로 본다
        const changed: string[] = subject.linksCustom ? ['임의 사용자를 직원으로 연결'] : []
        changed.push(...PROFILE_FIELDS.filter((field) => target[field] !== profile[field]).map((field) => PROFILE_LABELS[field]))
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
            plan.warnings.push({ key: employee_no, message: '인사 명부에 없지만 실행한 관리자 본인이라 삭제하거나 차단하지 않습니다' })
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

    private warnInvalidRows({ employees, accounts }: Cleaned, { warnings }: Plan): void {
        for (const { sheet_name, row_number, column } of [...employees.invalid_rows, ...accounts.invalid_rows]) {
            warnings.push({ key: '', message: `'${sheet_name}' 탭 ${row_number}행: ${column} 값이 숫자가 아닙니다` })
        }
    }

    private warnSkipped({ employee_no, row }: Subject, reason: string, { counts, warnings }: Plan): void {
        if (row) {
            counts.skipped += 1
        }
        warnings.push({ key: employee_no, message: row ? `인사 명부 ${row.row_number}행: ${reason}` : reason })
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
