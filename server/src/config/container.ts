import { asClass, asFunction, asValue, createContainer, type AwilixContainer } from 'awilix/browser'
import { AccountRepository } from '../domain/account/repository/accountRepository.ts'
import { ACCOUNT_HEADERS, AccountMapper } from '../domain/account/repository/mapper/accountMapper.ts'
import { AccountService } from '../domain/account/service/accountService.ts'
import { GoogleRawSheetClient, type RawSheetClient } from '../common/sheet/rawSheetClient.ts'
import { RowReader } from '../common/sheet/rowReader.ts'
import { GoogleSheetClient, type SheetClient } from '../common/sheet/sheetClient.ts'
import { ScriptLock, type Lock } from '../common/lock/scriptLock.ts'
import { Logger } from '../common/logger/logger.ts'
import { SyncLogger } from '../common/syncLogger.ts'
import { HttpGoogleOAuthRepository, type GoogleOAuthRepository } from '../domain/auth/repository/googleOAuthRepository.ts'
import { CacheAccessTokenRepository, type AccessTokenRepository } from '../domain/auth/repository/accessTokenRepository.ts'
import { SESSION_HEADERS, SessionMapper } from '../domain/auth/repository/mapper/sessionMapper.ts'
import { SessionRepository } from '../domain/auth/repository/sessionRepository.ts'
import { GasTokenGenerator, type TokenGenerator } from '../domain/auth/repository/tokenGenerator.ts'
import { AuthService } from '../domain/auth/service/authService.ts'
import { SessionService } from '../domain/auth/service/sessionService.ts'
import { EMPLOYEE_HEADERS, EmployeeMapper } from '../domain/employee/repository/mapper/employeeMapper.ts'
import { EmployeeRepository } from '../domain/employee/repository/employeeRepository.ts'
import { EmployeeService } from '../domain/employee/service/employeeService.ts'
import { DailyLogRepository } from '../domain/log/repository/dailyLogRepository.ts'
import { DAILY_LOG_HEADERS, DailyLogMapper } from '../domain/log/repository/mapper/dailyLogMapper.ts'
import { SystemLogService } from '../domain/log/service/systemLogService.ts'
import { ROLE_HEADERS, RoleMapper } from '../domain/role/repository/mapper/roleMapper.ts'
import { RoleRepository } from '../domain/role/repository/roleRepository.ts'
import { RoleService } from '../domain/role/service/roleService.ts'
import { PropertySettingRepository, type SettingRepository } from '../domain/setting/repository/settingRepository.ts'
import { AiProviderService } from '../domain/setting/service/aiProviderService.ts'
import { MenuAccessService } from '../domain/setting/service/menuAccessService.ts'
import { SettingService } from '../domain/setting/service/settingService.ts'
import { RawEmployeeMapper } from '../domain/sync/repository/mapper/rawEmployeeMapper.ts'
import { RawEmployeeRepository } from '../domain/sync/repository/rawEmployeeRepository.ts'
import { EmployeeResetService } from '../domain/sync/service/employeeResetService.ts'
import { EmployeeSyncService } from '../domain/sync/service/employeeSyncService.ts'
import { SYNC_LOG_HEADERS, SyncLogMapper } from '../domain/sync/repository/mapper/syncLogMapper.ts'
import { SYNC_RUN_HEADERS, SyncRunMapper } from '../domain/sync/repository/mapper/syncRunMapper.ts'
import { SyncLogRepository } from '../domain/sync/repository/syncLogRepository.ts'
import { SyncRunRepository } from '../domain/sync/repository/syncRunRepository.ts'
import { SyncRunService } from '../domain/sync/service/syncRunService.ts'
import { PostingRepository } from '../domain/posting/repository/postingRepository.ts'
import { POSTING_HEADERS, PostingMapper } from '../domain/posting/repository/mapper/postingMapper.ts'
import { PostingService } from '../domain/posting/service/postingService.ts'
import { InvitationRepository } from '../domain/invitation/repository/invitationRepository.ts'
import { INVITATION_HEADERS, InvitationMapper } from '../domain/invitation/repository/mapper/invitationMapper.ts'
import { InvitationService } from '../domain/invitation/service/invitationService.ts'
import { InterviewerService } from '../domain/invitation/service/interviewerService.ts'
import { ApplicantRepository } from '../domain/applicant/repository/applicantRepository.ts'
import { APPLICANT_HEADERS, ApplicantMapper } from '../domain/applicant/repository/mapper/applicantMapper.ts'
import { ApplicantService } from '../domain/applicant/service/applicantService.ts'
import { ClaudeResumeExtractRepository } from '../domain/applicant/repository/claudeResumeExtractRepository.ts'
import { GeminiResumeExtractRepository } from '../domain/applicant/repository/geminiResumeExtractRepository.ts'
import type { ResumeExtractRepository } from '../domain/applicant/repository/resumeExtractRepository.ts'
import { ResumeExtractService } from '../domain/applicant/service/resumeExtractService.ts'
import { BoardService } from '../domain/applicant/service/boardService.ts'
import { STAGE_HISTORY_HEADERS, StageHistoryMapper } from '../domain/applicant/repository/mapper/stageHistoryMapper.ts'
import { StageHistoryRepository } from '../domain/applicant/repository/stageHistoryRepository.ts'
import { WIDGET_HEADERS, WidgetMapper } from '../domain/dashboard/repository/mapper/widgetMapper.ts'
import { WidgetRepository } from '../domain/dashboard/repository/widgetRepository.ts'
import { WidgetService } from '../domain/dashboard/service/widgetService.ts'
import { MetricValueRepository } from '../domain/dashboard/repository/metricValueRepository.ts'
import { MetricService } from '../domain/dashboard/service/metricService.ts'

/** 컨테이너에 등록된 것. 이름은 각 클래스의 생성자가 받는 의존성 이름과 같아야 한다. */
export interface Cradle {
    now: () => Date
    lock: Lock
    logger: Logger
    syncLogger: SyncLogger
    rowReader: RowReader
    rawSheetClient: RawSheetClient
    accountSheet: SheetClient
    accountMapper: AccountMapper
    accountRepository: AccountRepository
    accountService: AccountService
    employeeSheet: SheetClient
    employeeMapper: EmployeeMapper
    employeeRepository: EmployeeRepository
    employeeService: EmployeeService
    roleSheet: SheetClient
    roleMapper: RoleMapper
    roleRepository: RoleRepository
    roleService: RoleService
    googleOAuthRepository: GoogleOAuthRepository
    tokenGenerator: TokenGenerator
    accessTokenRepository: AccessTokenRepository
    sessionSheet: SheetClient
    sessionMapper: SessionMapper
    sessionRepository: SessionRepository
    sessionService: SessionService
    authService: AuthService
    settingRepository: SettingRepository
    settingService: SettingService
    menuAccessService: MenuAccessService
    aiProviderService: AiProviderService
    logSheet: SheetClient
    dailyLogMapper: DailyLogMapper
    dailyLogRepository: DailyLogRepository
    systemLogService: SystemLogService
    rawEmployeeMapper: RawEmployeeMapper
    rawEmployeeRepository: RawEmployeeRepository
    employeeSyncService: EmployeeSyncService
    employeeResetService: EmployeeResetService
    syncRunSheet: SheetClient
    syncRunMapper: SyncRunMapper
    syncRunRepository: SyncRunRepository
    syncLogSheet: SheetClient
    syncLogMapper: SyncLogMapper
    syncLogRepository: SyncLogRepository
    syncRunService: SyncRunService
    postingSheet: SheetClient
    postingMapper: PostingMapper
    postingRepository: PostingRepository
    postingService: PostingService
    invitationSheet: SheetClient
    invitationMapper: InvitationMapper
    invitationRepository: InvitationRepository
    invitationService: InvitationService
    interviewerService: InterviewerService
    applicantSheet: SheetClient
    applicantMapper: ApplicantMapper
    applicantRepository: ApplicantRepository
    applicantService: ApplicantService
    boardService: BoardService
    stageHistorySheet: SheetClient
    stageHistoryMapper: StageHistoryMapper
    stageHistoryRepository: StageHistoryRepository
    widgetSheet: SheetClient
    widgetMapper: WidgetMapper
    widgetRepository: WidgetRepository
    widgetService: WidgetService
    metricValueRepository: MetricValueRepository
    metricService: MetricService
    geminiResumeExtractRepository: ResumeExtractRepository
    claudeResumeExtractRepository: ResumeExtractRepository
    resumeExtractService: ResumeExtractService
}

/** 의존성을 모두 등록한 컨테이너를 만든다. 꺼낼 때 필요한 것을 만들어 연결하고, 한 번 만든 것은 다시 쓴다. */
export function createAppContainer(): AwilixContainer<Cradle> {
    return createContainer<Cradle>({ strict: true }).register({
        now: asValue(() => new Date()),
        lock: asClass(ScriptLock).singleton(),
        logger: asClass(Logger).singleton(),
        syncLogger: asClass(SyncLogger).singleton(),
        rowReader: asClass(RowReader).singleton(),
        rawSheetClient: asClass(GoogleRawSheetClient).singleton(),
        accountSheet: asFunction(() => new GoogleSheetClient('직원_계정', ACCOUNT_HEADERS)).singleton(),
        accountMapper: asClass(AccountMapper).singleton(),
        accountRepository: asClass(AccountRepository).singleton(),
        accountService: asClass(AccountService).singleton(),
        employeeSheet: asFunction(() => new GoogleSheetClient('직원', EMPLOYEE_HEADERS)).singleton(),
        employeeMapper: asClass(EmployeeMapper).singleton(),
        employeeRepository: asClass(EmployeeRepository).singleton(),
        employeeService: asClass(EmployeeService).singleton(),
        roleSheet: asFunction(() => new GoogleSheetClient('권한', ROLE_HEADERS)).singleton(),
        roleMapper: asClass(RoleMapper).singleton(),
        roleRepository: asClass(RoleRepository).singleton(),
        roleService: asClass(RoleService).singleton(),
        googleOAuthRepository: asClass(HttpGoogleOAuthRepository).singleton(),
        tokenGenerator: asClass(GasTokenGenerator).singleton(),
        accessTokenRepository: asClass(CacheAccessTokenRepository).singleton(),
        sessionSheet: asFunction(() => new GoogleSheetClient('로그인_세션', SESSION_HEADERS)).singleton(),
        sessionMapper: asClass(SessionMapper).singleton(),
        sessionRepository: asClass(SessionRepository).singleton(),
        sessionService: asClass(SessionService).singleton(),
        authService: asClass(AuthService).singleton(),
        settingRepository: asClass(PropertySettingRepository).singleton(),
        settingService: asClass(SettingService).singleton(),
        menuAccessService: asClass(MenuAccessService).singleton(),
        aiProviderService: asClass(AiProviderService).singleton(),
        logSheet: asFunction(() => new GoogleSheetClient('시스템_로그', DAILY_LOG_HEADERS)).singleton(),
        dailyLogMapper: asClass(DailyLogMapper).singleton(),
        dailyLogRepository: asClass(DailyLogRepository).singleton(),
        systemLogService: asClass(SystemLogService).singleton(),
        rawEmployeeMapper: asClass(RawEmployeeMapper).singleton(),
        rawEmployeeRepository: asClass(RawEmployeeRepository).singleton(),
        employeeSyncService: asClass(EmployeeSyncService).singleton(),
        employeeResetService: asClass(EmployeeResetService).singleton(),
        syncRunSheet: asFunction(() => new GoogleSheetClient('동기화_실행', SYNC_RUN_HEADERS)).singleton(),
        syncRunMapper: asClass(SyncRunMapper).singleton(),
        syncRunRepository: asClass(SyncRunRepository).singleton(),
        syncLogSheet: asFunction(() => new GoogleSheetClient('동기화_로그', SYNC_LOG_HEADERS)).singleton(),
        syncLogMapper: asClass(SyncLogMapper).singleton(),
        syncLogRepository: asClass(SyncLogRepository).singleton(),
        syncRunService: asClass(SyncRunService).singleton(),
        postingSheet: asFunction(() => new GoogleSheetClient('공고', POSTING_HEADERS)).singleton(),
        postingMapper: asClass(PostingMapper).singleton(),
        postingRepository: asClass(PostingRepository).singleton(),
        postingService: asClass(PostingService).singleton(),
        invitationSheet: asFunction(() => new GoogleSheetClient('면접관_초대', INVITATION_HEADERS)).singleton(),
        invitationMapper: asClass(InvitationMapper).singleton(),
        invitationRepository: asClass(InvitationRepository).singleton(),
        invitationService: asClass(InvitationService).singleton(),
        interviewerService: asClass(InterviewerService).singleton(),
        applicantSheet: asFunction(() => new GoogleSheetClient('지원자', APPLICANT_HEADERS)).singleton(),
        applicantMapper: asClass(ApplicantMapper).singleton(),
        applicantRepository: asClass(ApplicantRepository).singleton(),
        applicantService: asClass(ApplicantService).singleton(),
        boardService: asClass(BoardService).singleton(),
        stageHistorySheet: asFunction(() => new GoogleSheetClient('단계_이력', STAGE_HISTORY_HEADERS)).singleton(),
        stageHistoryMapper: asClass(StageHistoryMapper).singleton(),
        stageHistoryRepository: asClass(StageHistoryRepository).singleton(),
        widgetSheet: asFunction(() => new GoogleSheetClient('대시보드_칸', WIDGET_HEADERS)).singleton(),
        widgetMapper: asClass(WidgetMapper).singleton(),
        widgetRepository: asClass(WidgetRepository).singleton(),
        widgetService: asClass(WidgetService).singleton(),
        metricValueRepository: asClass(MetricValueRepository).singleton(),
        metricService: asClass(MetricService).singleton(),
        geminiResumeExtractRepository: asClass(GeminiResumeExtractRepository).singleton(),
        claudeResumeExtractRepository: asClass(ClaudeResumeExtractRepository).singleton(),
        resumeExtractService: asClass(ResumeExtractService).singleton(),
    })
}

export const container = createAppContainer()
