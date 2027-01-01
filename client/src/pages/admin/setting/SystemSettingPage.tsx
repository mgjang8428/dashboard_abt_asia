import type { Setting } from '../../../model/admin/settingApi.ts'
import { useAiProvider } from './hooks/useAiProvider.ts'
import { useSystemSetting } from './hooks/useSystemSetting.ts'
import AiSettingSection from './components/AiSettingSection.tsx'
import PdfPreviewTrial from './components/PdfPreviewTrial.tsx'
import SettingSwitch from '../components/SettingSwitch.tsx'

const switches: { key: keyof Setting; label: string; description: string }[] = [
  {
    key: 'log_debug',
    label: 'DEBUG 로그 기록',
    description: '요청마다 시트에 기록해 앱이 느려질 수 있습니다. 문제를 찾을 때만 켜세요',
  },
  { key: 'log_info', label: 'INFO 로그 기록', description: '로그인, 로그아웃, 사용자 관리 작업을 기록합니다' },
]

function SystemSettingPage() {
  const { loadState, setting, saving, saveError, retry, toggle } = useSystemSetting()
  const ai = useAiProvider()

  return (
    <>
      <h3>시스템 설정</h3>

      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중...</p>}

      {loadState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            시스템 설정을 불러오지 못했습니다
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {loadState === 'ready' && setting && (
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm text-gray-500">WARN과 ERROR 로그는 항상 기록됩니다.</p>

          {saveError && (
            <p role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          <div className="divide-y divide-gray-200 rounded-xs border border-gray-200 bg-white">
            {switches.map(({ key, label, description }) => (
              <SettingSwitch
                key={key}
                label={label}
                description={description}
                checked={setting[key]}
                blocked={saving}
                onToggle={() => toggle(key)}
              />
            ))}
          </div>

          <p role="status" className="text-sm text-gray-500">
            {saving ? '저장하는 중...' : ''}
          </p>
        </div>
      )}

      <AiSettingSection {...ai} />
      <PdfPreviewTrial />
    </>
  )
}

export default SystemSettingPage
