import { SystemSetting } from '../entity/systemSetting.ts'

/** 시스템 설정을 읽고 저장한다. */
export interface SettingRepository {
    /** 저장한 적이 없거나 값이 잘못됐으면 처음 값(DEBUG 끔, INFO 켬)을 쓴다. */
    find(): SystemSetting
    update(setting: SystemSetting): void
}

/** 엔티티의 값 이름 → 스크립트 속성 이름. 시스템 설정은 모두 SYS_SET_으로 시작한다. */
const PROPERTY_NAMES = { log_debug: 'SYS_SET_LOG_DEBUG', log_info: 'SYS_SET_LOG_INFO' } as const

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
