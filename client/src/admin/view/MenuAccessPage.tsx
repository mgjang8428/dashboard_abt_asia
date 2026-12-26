import { useId } from 'react'
import { useMenuAccess } from '../viewmodel/useMenuAccess.ts'
import SettingSwitch from './SettingSwitch.tsx'

type Menu = Parameters<ReturnType<typeof useMenuAccess>['toggle']>[1]

const descriptions: Record<Menu, string> = {
  recruit: '끄면 초대받은 면접관도 공고와 지원자를 볼 수 없습니다',
  dashboard: '아직 준비 중인 메뉴입니다',
}

function MenuAccessPage() {
  const { loadState, groups, saving, saveError, retry, toggle } = useMenuAccess()
  const id = useId()

  return (
    <main className="flex flex-col gap-4 p-6">
      <h3>권한별 메뉴</h3>

      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중...</p>}

      {loadState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            권한별 메뉴를 불러오지 못했습니다
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm text-gray-500">관리자는 항상 모든 메뉴를 봅니다. 바꾸면 다음 요청부터 적용됩니다.</p>

          {saveError && (
            <p role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          {groups.map(({ roleId, title, switches }) => (
            <div key={roleId} role="group" aria-labelledby={`${id}-${roleId}`} className="flex flex-col gap-2">
              <h4 id={`${id}-${roleId}`} className="font-semibold text-gray-900">
                {title}
              </h4>
              <div className="divide-y divide-gray-200 rounded-xs border border-gray-200 bg-white">
                {switches.map(({ key, label, checked }) => (
                  <SettingSwitch
                    key={key}
                    label={label}
                    description={descriptions[key]}
                    checked={checked}
                    blocked={saving}
                    onToggle={() => toggle(roleId, key)}
                  />
                ))}
              </div>
            </div>
          ))}

          <p role="status" className="text-sm text-gray-500">
            {saving ? '저장하는 중...' : ''}
          </p>
        </div>
      )}
    </main>
  )
}

export default MenuAccessPage
