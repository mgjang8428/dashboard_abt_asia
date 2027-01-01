import { useId } from 'react'
import { AI_NAMES, AI_PROVIDERS, type AiProvider } from '../../../../model/aiProvider.ts'
import SettingSwitch from '../../components/SettingSwitch.tsx'
import type { useAiProvider } from '../hooks/useAiProvider.ts'

const companies: Record<AiProvider, string> = { gemini: 'Google', claude: 'Anthropic' }

/** AI 기능 스위치와 이력서를 읽는 AI 고르기. */
function AiSettingSection({
  loadState,
  setting,
  saving,
  saveError,
  disabledMessage,
  retry,
  toggle,
  select,
}: ReturnType<typeof useAiProvider>) {
  const name = useId()
  const descriptionId = useId()

  return (
    <div className="mt-6">
      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중...</p>}

      {loadState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            AI 설정을 불러오지 못했습니다
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {loadState === 'ready' && setting && (
        <div className="flex max-w-2xl flex-col gap-3">
          {/* 바뀐 문구를 읽어 주도록 영역은 항상 둔다 */}
          <div role="status">
            {disabledMessage && (
              <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                {disabledMessage}
              </p>
            )}
          </div>

          {saveError && (
            <p role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          <div className="rounded-xs border border-gray-200 bg-white">
            <SettingSwitch
              label="AI 기능 사용"
              description="지원자 등록·수정 창에서 이력서를 AI로 읽습니다. 끄면 직접 적어야 합니다"
              checked={setting.enabled}
              blocked={saving}
              onToggle={toggle}
            />
          </div>

          <fieldset aria-describedby={descriptionId} className="rounded-xs border-gray-200 bg-white">
            <legend>이력서를 읽는 AI</legend>
            <p id={descriptionId} className="mb-3 text-sm text-gray-500">
              지원자 등록·수정 창에서 고른 이력서 PDF를 이 AI로 보냅니다.
            </p>
            <div className="flex flex-col items-start gap-2">
              {AI_PROVIDERS.map((provider) => {
                const available = setting.available.includes(provider)
                return (
                  <label
                    key={provider}
                    className={`flex items-center gap-2 ${
                      available && !saving ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                    }`}
                  >
                    {/* 저장 중에 disabled를 쓰면 키보드 포커스를 잃으므로 aria-disabled로 표시하고 store가 막는다 */}
                    <input
                      type="radio"
                      name={name}
                      value={provider}
                      checked={setting.provider === provider}
                      disabled={!available}
                      aria-disabled={saving || !available}
                      onChange={() => select(provider)}
                    />
                    <span className="w-16">{AI_NAMES[provider]}</span>
                    <span className="font-normal text-gray-500">
                      {companies[provider]}
                      {!available && ' · API 키가 없어 고를 수 없습니다'}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <p role="status" className="text-sm text-gray-500">
            {saving ? '저장하는 중...' : ''}
          </p>
        </div>
      )}
    </div>
  )
}

export default AiSettingSection
