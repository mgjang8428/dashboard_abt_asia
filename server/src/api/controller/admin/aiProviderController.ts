import { container } from '../../../config/container.ts'
import { parseUpdateAiProviderRequest, toAiProviderResponse } from '../../dto/admin/aiProviderDto.ts'
import type { Handler } from '../../types.ts'

/** AI 설정을 돌려준다. */
export const get: Handler = () => ({ status: 200, data: toAiProviderResponse(container.cradle.aiProviderService.find()) })

/** AI 설정을 바꾸고, 바뀐 설정을 돌려준다. */
export const update: Handler = (request) => {
    const setting = container.cradle.aiProviderService.update(parseUpdateAiProviderRequest(request))
    return { status: 200, data: toAiProviderResponse(setting) }
}
