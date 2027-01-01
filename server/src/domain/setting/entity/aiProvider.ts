import type { Fields } from '../../../common/fields.ts'

/** 이력서를 읽을 수 있는 AI. */
export const AI_PROVIDERS = ['gemini', 'claude'] as const

export type AiProvider = typeof AI_PROVIDERS[number]

/** 화면의 안내와 로그에 적는 이름. */
export const AI_PROVIDER_NAMES: Record<AiProvider, string> = { gemini: 'Gemini', claude: 'Claude' }

/** AI마다 API 키를 두는 스크립트 속성 이름. */
export const AI_KEY_PROPERTIES: Record<AiProvider, string> = { gemini: 'GEMINI_API_KEY', claude: 'ANTHROPIC_API_KEY' }

/** 관리자가 화면에서 바꾸는 AI 설정. */
export class AiSetting {
    /** AI 기능 스위치. */
    enabled: boolean
    /** 고른 AI. 고르지 않았으면 null. */
    provider: AiProvider | null

    constructor(fields: Fields<AiSetting>) {
        this.enabled = fields.enabled
        this.provider = fields.provider
    }

    /** 지금 쓰는 AI. 스위치가 꺼졌거나 고른 AI가 없으면 null이다. 키가 있는지는 보지 않는다. */
    activeProvider(): AiProvider | null {
        return this.enabled ? this.provider : null
    }

    /** 스위치를 바꾸고, 실제로 바뀌었는지 반환한다. */
    changeEnabled(enabled: boolean): boolean {
        const changed = this.enabled !== enabled
        this.enabled = enabled
        return changed
    }

    /** AI를 바꾸고, 실제로 바뀌었는지 반환한다. */
    changeProvider(provider: AiProvider): boolean {
        const changed = this.provider !== provider
        this.provider = provider
        return changed
    }
}
