import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { AccountResult } from '../../account/dto/accountDto.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { EmployeeResult } from '../../employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import {
    toCandidatesResult,
    toInterviewersResult,
    type BlockedResult,
    type CancelInvitationCommand,
    type CandidatesResult,
    type CreateInvitationCommand,
    type InterviewersResult,
    type InvitedResult,
    type InviteResult,
    type NotRegisteredResult,
} from '../dto/invitationDto.ts'
import { isCompanyEmail } from '../entity/companyEmail.ts'
import { GENERAL_ROLE_ID, isInvitableRole } from '../entity/viewScope.ts'
import type { InvitationService } from './invitationService.ts'

/** 잠금 안에서 저장한 결과와, 저장한 뒤 남길 로그. */
interface Saved {
    result: InvitedResult['result']
    logs: string[]
}

export interface InterviewerServiceDeps {
    postingService: PostingService
    invitationService: InvitationService
    accountService: AccountService
    employeeService: EmployeeService
    lock: Lock
    logger: Logger
    now: () => Date
}

/** 관리자가 공고에 면접관을 초대하고 취소한다. */
export class InterviewerService {
    private readonly postingService: PostingService
    private readonly invitationService: InvitationService
    private readonly accountService: AccountService
    private readonly employeeService: EmployeeService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({
        postingService, invitationService, accountService, employeeService, lock, logger, now,
    }: InterviewerServiceDeps) {
        this.postingService = postingService
        this.invitationService = invitationService
        this.accountService = accountService
        this.employeeService = employeeService
        this.lock = lock
        this.logger = logger
        this.now = now
    }

    /**
     * 메일로 공고에 초대한다. 마감 공고에도 된다.
     * 처음 보는 메일이거나 차단된 사람이면 확인(confirm)을 받은 일만 하고, 아니면 쓰지 않고 안내를 반환한다.
     */
    create(command: CreateInvitationCommand): InviteResult {
        const email = this.accountService.toValidEmail(command.email)
        if (email === null) {
            throw new DomainError('이메일 형식이 올바르지 않아요')
        }
        const outcome = this.runAsAdmin(command.requester_id, (requester) => this.invite({ ...command, email }, requester))
        if (!('logs' in outcome)) {
            return outcome
        }
        for (const message of outcome.logs) {
            this.logger.info(message)
        }
        return { result: outcome.result, ...this.findInterviewers(command.posting_id) }
    }

    /** 추천할 사람. 활성인 C레벨과 일반이고, 이미 초대된 사람도 들어 있다. */
    findCandidates(): CandidatesResult {
        return toCandidatesResult(this.accountService.findAllUsers().filter(({ account }) =>
            account.status === 'ACTIVE' && isInvitableRole(account.role_id)))
    }

    /** 초대를 취소한다. 행은 남기고 삭제 상태로 바꾼다. */
    softDelete({ invitation_id, requester_id }: CancelInvitationCommand): InterviewersResult {
        const { posting_id, participant_id, changed } = this.runAsAdmin(requester_id, () =>
            this.invitationService.softDelete(invitation_id, this.timestamp()))
        if (changed) {
            this.logger.info(`면접관 초대 취소: 공고 ${posting_id}, 직원 ${participant_id}번`)
        }
        return this.findInterviewers(posting_id)
    }

    /** 메일이 누구의 것인지 판단해 초대한다. 위에서부터 처음 맞는 경우를 따른다. 잠금 안에서 부른다. */
    private invite(command: CreateInvitationCommand, requester: AccountResult): Saved | NotRegisteredResult | BlockedResult {
        const { posting_id, email, confirm } = command
        this.assertPostingExists(posting_id)
        const { accounts, invalid_rows_message } = this.accountService.findByEmailWithDeleted(email)
        if (accounts.length === 0) {
            if (confirm !== 'REGISTER') {
                return { result: 'NOT_REGISTERED', is_company_email: isCompanyEmail(email) }
            }
            if (invalid_rows_message !== null) {
                throw new DomainError(invalid_rows_message)
            }
            return this.registerAndInvite(posting_id, email, requester.employee_id)
        }

        // 삭제하고 다시 등록한 사람은 삭제되지 않은 계정으로 본다
        const account = accounts.find((candidate) => candidate.deleted_at === '')
        const employee = account ? this.employeeService.findById(account.employee_id) : null
        if (!account || !employee) {
            throw new DomainError('퇴사했거나 삭제된 사람은 초대할 수 없어요')
        }
        this.assertInvitable(account)
        if (account.status !== 'ACTIVE') {
            return this.inviteBlocked(command, account, employee, requester)
        }
        // 초대는 확인한 적이 없으므로 활성으로만 바꾸겠다고 한 요청으로는 초대하지 않는다
        if (confirm === 'ACTIVATE_ONLY' && !this.isInvited(posting_id, employee.employee_id)) {
            throw new DomainError('그사이 상태가 바뀌었어요. 다시 확인해 주세요')
        }
        const invitationId = this.addInvitation(posting_id, employee.employee_id, requester.employee_id)
        if (invitationId === null) {
            return { result: 'ALREADY_INVITED', logs: [] }
        }
        return { result: 'INVITED', logs: [this.toInviteLog(posting_id, employee.employee_id)] }
    }

    /** 차단된 사람은 안내에서 본 계정이고 확인한 일이 지금 상태와 맞을 때만 활성으로 바꾼다. */
    private inviteBlocked(
        { posting_id, email, confirm, account_id, requester_id }: CreateInvitationCommand,
        account: AccountResult, employee: EmployeeResult, requester: AccountResult,
    ): Saved | BlockedResult {
        const invited = this.isInvited(posting_id, employee.employee_id)
        if (account_id !== account.account_id || confirm !== (invited ? 'ACTIVATE_ONLY' : 'ACTIVATE')) {
            return {
                result: invited ? 'BLOCKED_INVITED' : 'BLOCKED',
                account_id: account.account_id,
                name: employee.name,
                email,
            }
        }
        const activate = () => this.accountService.changeStatus({ account_id: account.account_id, status: 'ACTIVE', requester_id })
        if (invited) {
            activate()
            return { result: 'ACTIVATED', logs: [] }
        }
        // 접근이 열리는 계정은 마지막에 쓴다
        const invitationId = this.addInvitation(posting_id, employee.employee_id, requester.employee_id)
        try {
            activate()
        } catch (error) {
            this.cancelInvitation(invitationId)
            throw error
        }
        return { result: 'INVITED', logs: [this.toInviteLog(posting_id, employee.employee_id)] }
    }

    /**
     * 임의 사용자로 등록하면서 초대한다. 직원, 초대, 계정 순서로 써서 어디에서 끊겨도 로그인할 수 없게 하고,
     * 도중에 실패하면 이번에 쓴 것을 삭제 상태로 바꾼다. 계정의 잘못된 행은 부르기 전에 확인한다.
     */
    private registerAndInvite(postingId: string, email: string, inviterId: number): Saved {
        // 직원 탭의 잘못된 행은 첫 저장인 직원 생성이 확인한다
        this.invitationService.assertAllRowsReadable()
        const { employee_id } = this.employeeService.create({
            employee_no: '', name: '', corporation: '', team: '', part: '', joined_on: '', english_nickname: '',
            position: '', job: '', category: '',
        })
        let invitationId: number | null = null
        try {
            invitationId = this.addInvitation(postingId, employee_id, inviterId)
            const { account_id } = this.accountService.create({ employee_id, email, role_id: GENERAL_ROLE_ID })
            return { result: 'INVITED', logs: [`사용자 등록: 계정 ${account_id}번`, this.toInviteLog(postingId, employee_id)] }
        } catch (error) {
            this.cancelInvitation(invitationId)
            this.cancelEmployee(employee_id)
            throw error
        }
    }

    /** 초대 한 행을 쓰고 초대_id를 반환한다. 이미 초대된 사람이면 null. */
    private addInvitation(postingId: string, participantId: number, inviterId: number): number | null {
        const command = { posting_id: postingId, participant_id: participantId, inviter_id: inviterId }
        return this.invitationService.create(command, this.timestamp())
    }

    private isInvited(postingId: string, employeeId: number): boolean {
        return this.invitationService.findParticipantIds(postingId).includes(employeeId)
    }

    private findInterviewers(postingId: string): InterviewersResult {
        return toInterviewersResult(this.invitationService.findInterviewers(postingId))
    }

    /** 관리자는 초대 없이 모두 보고, 모르는 권한 번호는 시트가 잘못된 것이라 초대하지 않는다. */
    private assertInvitable({ is_admin, status, role_id }: AccountResult): void {
        if (is_admin) {
            // 여기서 활성으로 바꾸면 관리자 권한까지 살아난다
            throw new DomainError(status === 'ACTIVE'
                ? '관리자는 초대하지 않아도 볼 수 있어요'
                : '차단된 관리자 계정이에요. 사용자 관리에서 확인해 주세요')
        }
        if (!isInvitableRole(role_id)) {
            throw new DomainError('권한이 올바르지 않은 계정이에요. 사용자 관리에서 확인해 주세요')
        }
    }

    private assertPostingExists(postingId: string): void {
        if (!this.postingService.findById(postingId)) {
            throw new DomainError('공고가 없습니다')
        }
    }

    /** 이번에 쓴 초대를 삭제 상태로 바꾼다. 그것도 실패하면 사람이 고칠 수 있게 번호를 남긴다. */
    private cancelInvitation(invitationId: number | null): void {
        if (invitationId === null) {
            return
        }
        try {
            this.invitationService.softDelete(invitationId, this.timestamp())
        } catch {
            this.logger.error(`면접관 초대 ${invitationId}번: 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요`)
        }
    }

    /** 이번에 만든 직원을 삭제 상태로 바꾼다. 그것도 실패하면 사람이 고칠 수 있게 번호를 남긴다. */
    private cancelEmployee(employeeId: number): void {
        try {
            this.employeeService.softDelete(employeeId)
        } catch {
            this.logger.error(`직원 ${employeeId}번: 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요`)
        }
    }

    private toInviteLog(postingId: string, employeeId: number): string {
        return `면접관 초대: 공고 ${postingId}, 직원 ${employeeId}번`
    }

    /** 잠금 안에서 요청한 사람이 아직 활성 관리자인지 다시 확인하고 실행한다. 잠금을 기다리는 동안 권한을 잃을 수 있다. */
    private runAsAdmin<T>(requesterId: number, task: (requester: AccountResult) => T): T {
        return this.lock.run(() => {
            const requester = this.accountService.findById(requesterId)
            if (!requester || requester.status !== 'ACTIVE' || !requester.is_admin) {
                this.logger.warn('관리자 API 접근 거부')
                throw new ForbiddenError('관리자만 사용할 수 있습니다')
            }
            return task(requester)
        })
    }

    /** 현재 시각 문자열. */
    private timestamp(): string {
        return formatDateTime(this.now())
    }
}
