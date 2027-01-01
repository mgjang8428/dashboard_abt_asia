import { AI_KEY_PROPERTIES } from '../../setting/entity/aiProvider.ts'
import {
    HttpResumeExtractRepository,
    PROMPT,
    ResumeExtractError,
    SCHEMA,
    type ResumeExtractRequest,
} from './resumeExtractRepository.ts'

const API_URL = 'https://api.anthropic.com/v1/messages'
const API_VERSION = '2026-10-21'
/** 모델을 바꾸면 결과가 달라지므로 다시 확인한다. */
const MODEL = 'claude-haiku-5-5'
/** 생각하는 데 쓴 양도 들어가므로 넉넉히 둔다. */
const MAX_TOKENS = 8192

/** 스크립트 속성의 키로 Claude Messages API를 부른다. */
export class ClaudeResumeExtractRepository extends HttpResumeExtractRepository {
    protected readonly keyProperty = AI_KEY_PROPERTIES.claude

    protected toRequest(file: string, apiKey: string): ResumeExtractRequest {
        return {
            url: API_URL,
            headers: { 'x-api-key': apiKey, 'anthropic-version': API_VERSION },
            payload: {
                model: MODEL,
                max_tokens: MAX_TOKENS,
                messages: [{
                    role: 'user',
                    content: [
                        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file } },
                        { type: 'text', text: PROMPT },
                    ],
                }],
                output_config: { format: { type: 'json_schema', schema: { ...SCHEMA, additionalProperties: false } } },
            },
        }
    }

    /** 거절과 잘림은 200이어도 실패다. 결과 글 앞에 thinking 블록이 올 수 있다. */
    protected toResultText(response: Record<string, unknown>): string | null {
        if (response.stop_reason === 'refusal') {
            throw new ResumeExtractError('응답 거절', 200)
        }
        if (response.stop_reason === 'max_tokens') {
            throw new ResumeExtractError('응답 잘림', 200)
        }
        if (response.stop_reason !== 'end_turn' || !Array.isArray(response.content)) {
            return null
        }
        const block: unknown = response.content.find((item: unknown) => this.isObject(item) && item.type === 'text')
        return this.isObject(block) && typeof block.text === 'string' ? block.text : null
    }
}
