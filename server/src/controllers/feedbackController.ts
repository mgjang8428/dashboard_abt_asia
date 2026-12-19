import * as feedbackService from '../services/feedbackService.ts'
import type { Handler } from '../types.ts'

const FIELDS = ['writer', 'screen', 'element', 'selector', 'content'] as const
const MAX_LENGTH = 2000

export const list: Handler = () => {
    return { status: 200, data: feedbackService.listFeedback() }
}

export const create: Handler = (request) => {
    const data = (request.data ?? {}) as Record<string, unknown>
    const input = {} as feedbackService.NewFeedback
    for (const field of FIELDS) {
        const value = data[field]
        if (typeof value !== 'string') return { status: 400, data: `Bad Request: ${field}` }
        input[field] = value.slice(0, MAX_LENGTH)
    }
    if (!input.content.trim()) return { status: 400, data: 'Bad Request: content is empty' }
    if (!(feedbackService.WRITERS as readonly string[]).includes(input.writer)) {
        return { status: 400, data: 'Bad Request: writer' }
    }

    return { status: 201, data: feedbackService.addFeedback(input) }
}

export const remove: Handler = (request) => {
    const id = request.params?.id
    if (!id) return { status: 400, data: 'Bad Request: id' }
    if (!feedbackService.deleteFeedback(id)) return { status: 404, data: `Not Found: feedback ${id}` }
    return { status: 200, data: id }
}
