import { api } from '../api/api.ts'

/** 이력서를 읽는 AI. 화면에 보여주는 순서다. */
export const AI_PROVIDERS = ['gemini', 'claude'] as const

export type AiProvider = (typeof AI_PROVIDERS)[number]

export const AI_NAMES: Record<AiProvider, string> = { gemini: 'Gemini', claude: 'Claude' }

/** AI 기능이 꺼져 있을 때 입력 창에 보이는 안내. */
export const AI_OFF = 'AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요'

/** AI 설정. */
export interface AiSetting {
  /** 스위치의 값. AI 기능이 켜졌는지는 isAiEnabled로 판단한다. */
  enabled: boolean
  /** 고른 AI가 없으면 null. */
  provider: AiProvider | null
  /** API 키가 있는 AI. */
  available: AiProvider[]
}

/** 바꾸는 값 하나만 담는다. */
export type AiSettingChange = { enabled: boolean } | { provider: AiProvider }

/** AI 기능이 켜졌는지. 스위치가 켜져 있고, 고른 AI가 있고, 그 AI의 키가 있어야 한다. */
export function isAiEnabled({ enabled, provider, available }: AiSetting): boolean {
  return enabled && provider !== null && available.includes(provider)
}

export async function getAiSetting(): Promise<AiSetting> {
  return (await api.get<AiSetting>('/admin/settings/ai')).data
}

/** 값 하나를 바꾸고, 바뀐 설정 전체를 받는다. */
export async function updateAiSetting(change: AiSettingChange): Promise<AiSetting> {
  return (await api.put<AiSetting>('/admin/settings/ai', change)).data
}
