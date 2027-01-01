import { DomainError } from '../../../common/errors.ts'
import type { AiProviderResult } from '../../../domain/setting/dto/settingDto.ts'
import { AI_PROVIDERS, type AiProvider } from '../../../domain/setting/entity/aiProvider.ts'
import type { ApiRequest } from '../../types.ts'

/** 바꾸는 값 하나만 담는다. */
export interface UpdateAiProviderRequest {
    enabled?: boolean
    provider?: AiProvider
}

export interface AiProviderResponse {
    enabled: boolean
    provider: AiProvider | null
    available: AiProvider[]
}

export function parseUpdateAiProviderRequest({ data }: ApiRequest): UpdateAiProviderRequest {
    const { enabled, provider } = (data ?? {}) as Record<string, unknown>
    if (enabled === undefined) {
        return { provider: requireAiProvider(provider) }
    }
    if (provider !== undefined) {
        throw new DomainError('enabled와 provider 중 하나만 보내 주세요')
    }
    if (typeof enabled !== 'boolean') {
        throw new DomainError('enabled이(가) 올바르지 않습니다')
    }
    return { enabled }
}

export function toAiProviderResponse({ enabled, provider, available }: AiProviderResult): AiProviderResponse {
    return { enabled, provider, available }
}

export function requireAiProvider(value: unknown): AiProvider {
    const provider = AI_PROVIDERS.find((candidate) => candidate === value)
    if (!provider) {
        throw new DomainError('provider이(가) 올바르지 않습니다')
    }
    return provider
}
