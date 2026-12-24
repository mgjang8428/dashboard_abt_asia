import { container } from '../../../config/container.ts'
import { parseUpdateSettingRequest, toSettingResponse } from '../../dto/admin/settingDto.ts'
import type { Handler } from '../../types.ts'

/** 시스템 설정을 돌려준다. */
export const get: Handler = () => ({ status: 200, data: toSettingResponse(container.cradle.settingService.find()) })

/** 시스템 설정을 바꾸고, 바뀐 설정을 돌려준다. */
export const update: Handler = (request) => {
    const setting = container.cradle.settingService.update(parseUpdateSettingRequest(request))
    return { status: 200, data: toSettingResponse(setting) }
}
