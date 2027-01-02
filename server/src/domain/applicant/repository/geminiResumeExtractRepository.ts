import { AI_KEY_PROPERTIES } from '../../setting/entity/aiProvider.ts'
import { HttpResumeExtractRepository, PROMPT, SCHEMA, type ResumeExtractRequest } from './resumeExtractRepository.ts'

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const API_REVISION = '2026-05-20'
/** 모델을 바꾸면 결과가 달라지므로 다시 확인한다. */
const MODEL = 'gemini-3.5-flash-lite'

/** 스크립트 속성의 키로 Gemini Interactions API를 부른다. */
export class GeminiResumeExtractRepository extends HttpResumeExtractRepository {
    protected readonly keyProperty = AI_KEY_PROPERTIES.gemini

    protected toRequest(file: string, apiKey: string): ResumeExtractRequest {
        return {
            url: API_URL,
            headers: { 'x-goog-api-key': apiKey, 'Api-Revision': API_REVISION },
            payload: {
                model: MODEL,
                // 기본값은 요청과 결과를 Google에 보관하는 것이다
                store: false,
                input: [
                    { type: 'document', data: file, mime_type: 'application/pdf' },
                    { type: 'text', text: PROMPT },
                ],
                response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
            },
        }
    }

    /** 결과 글은 마지막 단계(model_output)의 content[0].text에 있다. */
    protected toResultText(response: Record<string, unknown>): string | null {
        const steps = Array.isArray(response.steps) ? response.steps : []
        const last: unknown = steps.at(-1)
        const content: unknown = this.isObject(last) && last.type === 'model_output' && Array.isArray(last.content)
            ? last.content[0]
            : null
        return this.isObject(content) && typeof content.text === 'string' ? content.text : null
    }
}
