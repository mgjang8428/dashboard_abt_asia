import type { AiProvider } from '../entity/aiProvider.ts'
import type { SettingRepository } from '../repository/settingRepository.ts'

export interface AiProviderServiceDeps {
    settingRepository: SettingRepository
}

/** 이력서를 읽는 AI 설정. */
export class AiProviderService {
    private readonly settingRepository: SettingRepository

    constructor({ settingRepository }: AiProviderServiceDeps) {
        this.settingRepository = settingRepository
    }

    /** 지금 쓰는 AI. AI 기능이 꺼져 있으면 null이다. */
    findActive(): AiProvider | null {
        return this.settingRepository.findAiSetting().activeProvider()
    }
}
