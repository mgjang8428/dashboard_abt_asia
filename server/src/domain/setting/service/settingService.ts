import type { Logger } from '../../../common/logger/logger.ts'
import { toSettingResult, type SettingResult, type UpdateSettingCommand } from '../dto/settingDto.ts'
import type { SettingRepository } from '../repository/settingRepository.ts'

/** 로그에 적는 설정 이름. */
const LABELS = { log_debug: 'DEBUG 로그 기록', log_info: 'INFO 로그 기록' } as const

export interface SettingServiceDeps {
    settingRepository: SettingRepository
    logger: Logger
}

export class SettingService {
    private readonly settingRepository: SettingRepository
    private readonly logger: Logger

    constructor({ settingRepository, logger }: SettingServiceDeps) {
        this.settingRepository = settingRepository
        this.logger = logger
    }

    find(): SettingResult {
        return toSettingResult(this.settingRepository.find())
    }

    /** 바뀐 것이 있을 때만 저장하고 로그를 남긴다. */
    update(command: UpdateSettingCommand): SettingResult {
        const setting = this.settingRepository.find()
        const changed = setting.update(command)
        if (changed.length > 0) {
            this.settingRepository.update(setting)
            this.logger.warn(`시스템 설정 변경: ${changed.map((name) => `${LABELS[name]} ${setting[name] ? '켬' : '끔'}`).join(', ')}`)
        }
        return toSettingResult(setting)
    }
}
