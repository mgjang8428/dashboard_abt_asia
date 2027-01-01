import { DomainError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toAiProviderResult, type AiProviderResult, type UpdateAiProviderCommand } from '../dto/settingDto.ts'
import { AI_PROVIDER_NAMES, AI_PROVIDERS, type AiProvider, type AiSetting } from '../entity/aiProvider.ts'
import type { SettingRepository } from '../repository/settingRepository.ts'

export interface AiProviderServiceDeps {
    settingRepository: SettingRepository
    logger: Logger
}

/** 이력서를 읽는 AI 설정. */
export class AiProviderService {
    private readonly settingRepository: SettingRepository
    private readonly logger: Logger

    constructor({ settingRepository, logger }: AiProviderServiceDeps) {
        this.settingRepository = settingRepository
        this.logger = logger
    }

    find(): AiProviderResult {
        return this.toResult(this.settingRepository.findAiSetting())
    }

    /** 지금 쓰는 AI. AI 기능이 꺼져 있으면 null이다. */
    findActive(): AiProvider | null {
        return this.settingRepository.findAiSetting().activeProvider()
    }

    /** 바뀐 값만 저장하고 로그를 남긴다. 키가 없는 AI로는 바꿀 수 없다. */
    update({ enabled, provider }: UpdateAiProviderCommand): AiProviderResult {
        const setting = this.settingRepository.findAiSetting()
        if (enabled !== undefined) {
            this.updateEnabled(setting, enabled)
        }
        if (provider !== undefined) {
            this.updateProvider(setting, provider)
        }
        return this.toResult(setting)
    }

    private updateEnabled(setting: AiSetting, enabled: boolean): void {
        if (setting.changeEnabled(enabled)) {
            this.settingRepository.updateAiEnabled(enabled)
            this.logger.warn(`시스템 설정 변경: AI 기능 ${enabled ? '켬' : '끔'}`)
        }
    }

    private updateProvider(setting: AiSetting, provider: AiProvider): void {
        const before = setting.provider
        if (!setting.changeProvider(provider)) {
            return
        }
        if (!this.settingRepository.hasApiKey(provider)) {
            throw new DomainError(`${AI_PROVIDER_NAMES[provider]} API 키가 없습니다. 스크립트 속성에 키를 먼저 넣어 주세요`)
        }
        this.settingRepository.updateAiProvider(provider)
        const beforeName = before === null ? '없음' : AI_PROVIDER_NAMES[before]
        this.logger.warn(`시스템 설정 변경: 이력서를 읽는 AI ${beforeName} → ${AI_PROVIDER_NAMES[provider]}`)
    }

    private toResult(setting: AiSetting): AiProviderResult {
        return toAiProviderResult(setting, AI_PROVIDERS.filter((provider) => this.settingRepository.hasApiKey(provider)))
    }
}
