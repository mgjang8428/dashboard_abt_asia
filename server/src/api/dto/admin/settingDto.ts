import { DomainError } from '../../../common/errors.ts'
import type { SettingResult } from '../../../domain/setting/dto/settingDto.ts'
import type { ApiRequest } from '../../types.ts'

export interface UpdateSettingRequest {
    log_debug: boolean
    log_info: boolean
}

export interface SettingResponse {
    log_debug: boolean
    log_info: boolean
}

export function parseUpdateSettingRequest({ data }: ApiRequest): UpdateSettingRequest {
    const { log_debug, log_info } = (data ?? {}) as Record<string, unknown>
    return { log_debug: toBoolean(log_debug, 'log_debug'), log_info: toBoolean(log_info, 'log_info') }
}

export function toSettingResponse({ log_debug, log_info }: SettingResult): SettingResponse {
    return { log_debug, log_info }
}

function toBoolean(value: unknown, name: string): boolean {
    if (typeof value !== 'boolean') {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
