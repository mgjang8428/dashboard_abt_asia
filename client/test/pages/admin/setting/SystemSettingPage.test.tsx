import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiSetting } from '../../../../src/model/aiProvider.ts'
import SystemSettingPage from '../../../../src/pages/admin/setting/SystemSettingPage.tsx'
import { toAiDisabledMessage, useAiProvider } from '../../../../src/pages/admin/setting/hooks/useAiProvider.ts'
import { useSystemSetting } from '../../../../src/pages/admin/setting/hooks/useSystemSetting.ts'

// 화면은 상태만 바꿔 그린다. 문구를 만드는 함수는 그대로 쓴다
vi.mock('../../../../src/pages/admin/setting/hooks/useAiProvider.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAiProvider: vi.fn(),
}))
vi.mock('../../../../src/pages/admin/setting/hooks/useSystemSetting.ts')

const ready: AiSetting = { enabled: true, provider: 'gemini', available: ['gemini', 'claude'] }

function page(
  setting: Partial<AiSetting> = {},
  ai: Partial<ReturnType<typeof useAiProvider>> = {},
  log: Partial<ReturnType<typeof useSystemSetting>> = {},
) {
  const merged = { ...ready, ...setting }
  vi.mocked(useAiProvider).mockReturnValue({
    loadState: 'ready',
    setting: merged,
    saving: false,
    saveError: null,
    disabledMessage: toAiDisabledMessage(merged),
    retry: vi.fn(),
    toggle: vi.fn(),
    select: vi.fn(),
    ...ai,
  })
  vi.mocked(useSystemSetting).mockReturnValue({
    loadState: 'ready',
    setting: { log_debug: false, log_info: true },
    saving: false,
    saveError: null,
    retry: vi.fn(),
    toggle: vi.fn(),
    ...log,
  })
  return renderToStaticMarkup(<SystemSettingPage />)
}

/** AI의 라디오 버튼 태그. */
const radio = (html: string, provider: string) =>
  html.match(new RegExp(`<input[^>]*value="${provider}"[^>]*>`))![0]

describe('시스템 설정의 AI 설정', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it.each([
    ['스위치가 꺼짐', { enabled: false, provider: null, available: [] }, 'AI 기능이 비활성화되어 있습니다'],
    [
      '두 키가 모두 없음',
      { provider: null, available: [] },
      'AI 기능이 비활성화되어 있습니다. GAS 스크립트 속성에 API 키를 넣어 주세요',
    ],
    ['고른 AI가 없음', { provider: null }, 'AI 기능이 비활성화되어 있습니다. 사용할 AI를 골라 주세요'],
    [
      '고른 AI의 키만 없음',
      { available: ['claude' as const] },
      'AI 기능이 비활성화되어 있습니다. Gemini API 키가 없습니다. 키를 넣거나 다른 AI를 골라 주세요',
    ],
  ])('%s이면 그 문구 하나를 보여준다', (_name, setting, message) => {
    const html = page(setting)

    expect(html).toContain(`>${message}</p>`)
    expect(html.match(/AI 기능이 비활성화/g)).toHaveLength(1)
  })

  it('AI 기능이 켜져 있으면 비활성화 문구가 없다', () => {
    expect(page()).not.toContain('AI 기능이 비활성화')
  })

  it('고른 AI를 표시하고, 고른 AI가 없으면 둘 다 비운다', () => {
    const chosen = page()
    expect(radio(chosen, 'gemini')).toContain('checked=""')
    expect(radio(chosen, 'claude')).not.toContain('checked=""')

    const none = page({ provider: null })
    expect(radio(none, 'gemini') + radio(none, 'claude')).not.toContain('checked=""')
  })

  it('키가 없는 AI는 막고 이유를 보여주며, 고른 표시는 그대로 둔다', () => {
    const html = page({ available: ['claude'] })

    expect(radio(html, 'gemini')).toContain('disabled=""')
    expect(radio(html, 'gemini')).toContain('checked=""')
    expect(radio(html, 'claude')).not.toContain('disabled=""')
    expect(html).toContain('Google · API 키가 없어 고를 수 없습니다')
    expect(html.match(/API 키가 없어 고를 수 없습니다/g)).toHaveLength(1)
  })

  it('스위치가 꺼져 있어도 AI를 고를 수 있다', () => {
    const html = page({ enabled: false })

    expect(radio(html, 'claude')).toContain('aria-disabled="false"')
    expect(radio(html, 'claude')).not.toContain(' disabled=""')
  })

  it('저장하는 동안에는 AI 스위치와 라디오를 모두 막는다', () => {
    const html = page({}, { saving: true })

    expect(radio(html, 'gemini')).toContain('aria-disabled="true"')
    expect(radio(html, 'claude')).toContain('aria-disabled="true"')
    // 로그 스위치 둘은 따로 저장하므로 막지 않는다
    expect(html.match(/<button[^>]*role="switch"[^>]*aria-disabled="true"/g)).toHaveLength(1)
    expect(html).toContain('저장하는 중...')
  })

  it('저장에 실패한 이유를 보여준다', () => {
    expect(page({}, { saveError: '실패 이유' })).toMatch(/role="alert"[^>]*>실패 이유/)
  })

  it('AI 설정만 불러오지 못해도 로그 스위치는 쓸 수 있다', () => {
    const html = page({}, { loadState: 'error', setting: null, disabledMessage: null })

    expect(html).toContain('AI 설정을 불러오지 못했습니다')
    expect(html.match(/다시 시도/g)).toHaveLength(1)
    expect(html.match(/role="switch"/g)).toHaveLength(2)
  })

  it('로그 설정만 불러오지 못해도 AI 설정은 쓸 수 있다', () => {
    const html = page({}, {}, { loadState: 'error', setting: null })

    expect(html).toContain('시스템 설정을 불러오지 못했습니다')
    expect(html.match(/다시 시도/g)).toHaveLength(1)
    expect(html.match(/role="switch"/g)).toHaveLength(1)
    expect(html.match(/type="radio"/g)).toHaveLength(2)
  })
})
