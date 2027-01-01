import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MenuAccess } from '../../../../src/domain/setting/entity/menuAccess.ts'
import { SystemSetting } from '../../../../src/domain/setting/entity/systemSetting.ts'
import { PropertySettingRepository } from '../../../../src/domain/setting/repository/settingRepository.ts'

describe('PropertySettingRepository', () => {
    const repository = new PropertySettingRepository()
    let properties: Record<string, string>

    beforeEach(() => {
        properties = { CLEANED_DATA_SHEETS: 'id' }
        vi.stubGlobal('PropertiesService', {
            getScriptProperties: () => ({
                getProperty: (name: string) => properties[name] ?? null,
                setProperty: (name: string, value: string) => {
                    properties[name] = value
                },
                setProperties: (values: Record<string, string>, deleteAllOthers = false) => {
                    properties = deleteAllOthers ? values : { ...properties, ...values }
                },
            }),
        })
    })
    afterEach(() => vi.unstubAllGlobals())

    it.each([
        [{}, false, true],
        [{ SYS_SET_LOG_DEBUG: 'on', SYS_SET_LOG_INFO: 'off' }, true, false],
        [{ SYS_SET_LOG_DEBUG: 'off', SYS_SET_LOG_INFO: 'on' }, false, true],
        [{ SYS_SET_LOG_DEBUG: 'ON', SYS_SET_LOG_INFO: '' }, false, true],
    ])('%j을 읽는다. 없거나 잘못된 값은 처음 값으로 본다', (values, log_debug, log_info) => {
        Object.assign(properties, values)
        expect(repository.find()).toEqual({ log_debug, log_info })
    })

    it('저장한 값을 다시 읽고, 다른 속성은 그대로 둔다', () => {
        repository.update(new SystemSetting({ log_debug: true, log_info: false }))
        expect(repository.find()).toEqual({ log_debug: true, log_info: false })
        expect(properties).toEqual({ CLEANED_DATA_SHEETS: 'id', SYS_SET_LOG_DEBUG: 'on', SYS_SET_LOG_INFO: 'off' })
    })

    it.each([
        [{}, null],
        [{ SYS_SET_AI_PROVIDER: 'gemini' }, 'gemini'],
        [{ SYS_SET_AI_PROVIDER: 'claude' }, 'claude'],
        [{ SYS_SET_AI_PROVIDER: 'Claude' }, null],
        [{ SYS_SET_AI_PROVIDER: ' gemini' }, null],
        [{ SYS_SET_AI_PROVIDER: '' }, null],
        [{ SYS_SET_AI_PROVIDER: 'openai' }, null],
    ])('%j이면 고른 AI는 %s이다', (values, provider) => {
        Object.assign(properties, values)
        expect(repository.findAiSetting().provider).toBe(provider)
    })

    it.each([
        [{}, true],
        [{ SYS_SET_AI_ENABLED: 'on' }, true],
        [{ SYS_SET_AI_ENABLED: 'off' }, false],
        [{ SYS_SET_AI_ENABLED: 'ON' }, false],
        [{ SYS_SET_AI_ENABLED: '' }, false],
    ])('%j이면 AI 스위치는 %s이다', (values, enabled) => {
        Object.assign(properties, { SYS_SET_AI_PROVIDER: 'claude' }, values)
        const setting = repository.findAiSetting()
        expect(setting.enabled).toBe(enabled)
        expect(setting.activeProvider()).toBe(enabled ? 'claude' : null)
    })

    it.each([
        [2, 'recruit', true],
        [3, 'recruit', true],
        [2, 'dashboard', false],
        [3, 'dashboard', false],
    ] as const)('저장한 적이 없으면 권한 %i의 %s은 처음 값이다', (roleId, menu, enabled) => {
        expect(repository.findMenuAccess(roleId, menu)).toEqual({ role_id: roleId, menu, enabled })
    })

    it('메뉴는 값마다 속성 하나에 저장한다', () => {
        repository.updateMenuAccess(new MenuAccess({ role_id: 2, menu: 'dashboard', enabled: true }))
        repository.updateMenuAccess(new MenuAccess({ role_id: 3, menu: 'recruit', enabled: false }))

        expect(properties).toEqual({ CLEANED_DATA_SHEETS: 'id', SYS_SET_MENU_DASHBOARD_2: 'on', SYS_SET_MENU_RECRUIT_3: 'off' })
        expect(repository.findMenuAccess(2, 'dashboard').enabled).toBe(true)
        expect(repository.findMenuAccess(3, 'recruit').enabled).toBe(false)
    })
})
