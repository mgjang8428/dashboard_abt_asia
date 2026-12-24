import type { Fields } from '../../../common/fields.ts'

/** 관리자가 화면에서 바꾸는 시스템 설정. */
export class SystemSetting {
    /** DEBUG 로그를 시스템 로그에 기록할지. */
    log_debug: boolean
    /** INFO 로그를 시스템 로그에 기록할지. */
    log_info: boolean

    constructor(fields: Fields<SystemSetting>) {
        this.log_debug = fields.log_debug
        this.log_info = fields.log_info
    }

    /** 값을 바꾸고, 실제로 바뀐 것의 이름을 반환한다. */
    update(fields: Fields<SystemSetting>): (keyof Fields<SystemSetting>)[] {
        const changed = (['log_debug', 'log_info'] as const).filter((name) => this[name] !== fields[name])
        changed.forEach((name) => { this[name] = fields[name] })
        return changed
    }
}
