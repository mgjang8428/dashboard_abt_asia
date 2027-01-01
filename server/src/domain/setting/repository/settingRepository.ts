import { AI_KEY_PROPERTIES, AI_PROVIDERS, AiSetting, type AiProvider } from '../entity/aiProvider.ts'
import { MenuAccess, type Menu, type MenuRoleId } from '../entity/menuAccess.ts'
import { SystemSetting } from '../entity/systemSetting.ts'

/** 시스템 설정을 읽고 저장한다. */
export interface SettingRepository {
    /** 저장한 적이 없거나 값이 잘못됐으면 처음 값(DEBUG 끔, INFO 켬)을 쓴다. */
    find(): SystemSetting
    update(setting: SystemSetting): void
    /** 스위치는 저장한 적이 없으면 켜짐, 값이 잘못됐으면 꺼짐이다. AI는 저장한 적이 없거나 값이 잘못됐으면 고르지 않은 것이다. */
    findAiSetting(): AiSetting
    /** 키가 있는지만 본다. 공백뿐이면 없는 것이다. 키 값은 돌려주지 않는다. */
    hasApiKey(provider: AiProvider): boolean
    /** 스위치만 저장한다. */
    updateAiEnabled(enabled: boolean): void
    /** 고른 AI만 저장한다. */
    updateAiProvider(provider: AiProvider): void
    /** 저장한 적이 없으면 처음 값, 값이 잘못됐으면 꺼짐이다. */
    findMenuAccess(roleId: MenuRoleId, menu: Menu): MenuAccess
    /** 그 권한의 그 메뉴만 저장한다. */
    updateMenuAccess(access: MenuAccess): void
}

/** 엔티티의 값 이름 → 스크립트 속성 이름. 시스템 설정은 모두 SYS_SET_으로 시작한다. */
const PROPERTY_NAMES = { log_debug: 'SYS_SET_LOG_DEBUG', log_info: 'SYS_SET_LOG_INFO' } as const
const AI_ENABLED_PROPERTY = 'SYS_SET_AI_ENABLED'
const AI_PROVIDER_PROPERTY = 'SYS_SET_AI_PROVIDER'

/** 스크립트 속성에 저장하는 SettingRepository. 요청마다 읽으므로 시트보다 빠른 곳에 둔다. */
export class PropertySettingRepository implements SettingRepository {
    find(): SystemSetting {
        const properties = PropertiesService.getScriptProperties()
        return new SystemSetting({
            log_debug: this.toBoolean(properties.getProperty(PROPERTY_NAMES.log_debug), false),
            log_info: this.toBoolean(properties.getProperty(PROPERTY_NAMES.log_info), true),
        })
    }

    update({ log_debug, log_info }: SystemSetting): void {
        // 두 번째 값을 주지 않아 시트 위치 같은 다른 속성은 그대로 남는다
        PropertiesService.getScriptProperties().setProperties({
            [PROPERTY_NAMES.log_debug]: this.toValue(log_debug),
            [PROPERTY_NAMES.log_info]: this.toValue(log_info),
        })
    }

    findAiSetting(): AiSetting {
        const properties = PropertiesService.getScriptProperties()
        const enabled = properties.getProperty(AI_ENABLED_PROPERTY)
        const provider = properties.getProperty(AI_PROVIDER_PROPERTY)
        return new AiSetting({
            enabled: enabled === null || enabled === 'on',
            provider: AI_PROVIDERS.find((candidate) => candidate === provider) ?? null,
        })
    }

    hasApiKey(provider: AiProvider): boolean {
        return Boolean(PropertiesService.getScriptProperties().getProperty(AI_KEY_PROPERTIES[provider])?.trim())
    }

    updateAiEnabled(enabled: boolean): void {
        PropertiesService.getScriptProperties().setProperty(AI_ENABLED_PROPERTY, this.toValue(enabled))
    }

    updateAiProvider(provider: AiProvider): void {
        PropertiesService.getScriptProperties().setProperty(AI_PROVIDER_PROPERTY, provider)
    }

    findMenuAccess(roleId: MenuRoleId, menu: Menu): MenuAccess {
        const value = PropertiesService.getScriptProperties().getProperty(this.menuPropertyName(roleId, menu))
        if (value === null) {
            return MenuAccess.createDefault(roleId, menu)
        }
        // 깨진 값을 처음 값으로 보면 관리자가 끈 메뉴가 다시 켜질 수 있다
        return new MenuAccess({ role_id: roleId, menu, enabled: value === 'on' })
    }

    updateMenuAccess({ role_id, menu, enabled }: MenuAccess): void {
        PropertiesService.getScriptProperties().setProperty(this.menuPropertyName(role_id, menu), this.toValue(enabled))
    }

    private menuPropertyName(roleId: MenuRoleId, menu: Menu): string {
        return `SYS_SET_MENU_${menu.toUpperCase()}_${roleId}`
    }

    private toBoolean(value: string | null, defaultValue: boolean): boolean {
        if (value === 'on') {
            return true
        }
        return value === 'off' ? false : defaultValue
    }

    private toValue(value: boolean): string {
        return value ? 'on' : 'off'
    }
}
