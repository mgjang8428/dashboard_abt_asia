import type { SystemSetting } from '../entity/systemSetting.ts'

export interface UpdateSettingCommand {
    log_debug: boolean
    log_info: boolean
}

export interface SettingResult {
    log_debug: boolean
    log_info: boolean
}

export function toSettingResult({ log_debug, log_info }: SystemSetting): SettingResult {
    return { log_debug, log_info }
}
