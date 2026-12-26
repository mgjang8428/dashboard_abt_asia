import { container } from '../../../config/container.ts'
import {
    parseStartSyncRequest,
    parseSyncLogRequest,
    parseSyncResetPreviewRequest,
    toSyncLogResponse,
    toSyncResetPreviewResponse,
    toSyncResetResponse,
    toSyncRunResponse,
    toSyncStatusResponse,
} from '../../dto/admin/syncDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 동기화를 실행하고 끝난 실행을 돌려준다. 동기화가 실패해도 기록했으면 200이다. */
export const start: Handler = (request, context) => {
    // 지금은 직원 동기화뿐이라 종류는 확인만 한다
    parseStartSyncRequest(request)
    const run = container.cradle.employeeSyncService.run(context.account!.account_id)
    return { status: 200, data: toSyncRunResponse(run) }
}

/** 지금 초기화하면 지워질 면접관 초대 수를 돌려준다. */
export const getResetPreview: Handler = (request, context) => {
    // 지금은 직원 동기화뿐이라 종류는 확인만 한다
    parseSyncResetPreviewRequest(request)
    const preview = container.cradle.employeeResetService.findPreview(context.account!.account_id)
    return { status: 200, data: toSyncResetPreviewResponse(preview) }
}

/** 동기화한 데이터를 시트에서 실제로 지우고 지운 행 수를 돌려준다. */
export const reset: Handler = (request, context) => {
    // 지금은 직원 동기화뿐이라 종류는 확인만 한다
    parseStartSyncRequest(request)
    const result = container.cradle.employeeResetService.reset(context.account!.account_id)
    return { status: 200, data: toSyncResetResponse(result) }
}

/** 최근 실행을 최신순으로 돌려준다. */
export const getRecent: Handler = () => ({ status: 200, data: container.cradle.syncRunService.findRecent().map(toSyncRunResponse) })

/** 실행 한 번의 로그를 남긴 순서대로 돌려준다. */
export const getLogs: Handler = (request) => {
    const runId = parseSyncLogRequest(request)
    return { status: 200, data: container.cradle.syncRunService.findLogs(runId).map(toSyncLogResponse) }
}

/** 직원 수, 지금 동기화하면 반영될 수, 최근 동기화를 돌려준다. */
export const getStatus: Handler = (_request, context) => {
    const status = container.cradle.employeeSyncService.findStatus(context.account!.account_id)
    return { status: 200, data: toSyncStatusResponse(status) }
}
