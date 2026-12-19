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

/** 상태만 바꾼다(확인 / 확인 취소). */
export const updateStatus: Handler = (request) => {
    const { id, status } = (request.data ?? {}) as Record<string, unknown>
    if (typeof id !== 'string' || !id) return { status: 400, data: 'Bad Request: id' }
    if (typeof status !== 'string' || !(feedbackService.STATUSES as readonly string[]).includes(status)) {
        return { status: 400, data: 'Bad Request: status' }
    }
    if (!feedbackService.updateFeedbackStatus(id, status)) return { status: 404, data: `Not Found: feedback ${id}` }
    return { status: 200, data: id }
}

export const remove: Handler = (request) => {
    const id = request.params?.id
    if (!id) return { status: 400, data: 'Bad Request: id' }
    if (!feedbackService.deleteFeedback(id)) return { status: 404, data: `Not Found: feedback ${id}` }
    return { status: 200, data: id }
}
