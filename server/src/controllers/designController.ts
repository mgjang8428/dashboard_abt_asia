import * as designService from '../services/designService.ts'
import type { Handler } from '../types.ts'

const FIELDS = ['kind', 'screen', 'element', 'selector', 'content'] as const
const MAX_LENGTH = 2000

const isKind = (kind: string) => (designService.DESIGN_KINDS as readonly string[]).includes(kind)

export const list: Handler = () => {
    return { status: 200, data: designService.listDesignNotes() }
}

export const create: Handler = (request) => {
    const data = (request.data ?? {}) as Record<string, unknown>
    const input = {} as designService.NewDesignNote
    for (const field of FIELDS) {
        const value = data[field]
        if (typeof value !== 'string') return { status: 400, data: `Bad Request: ${field}` }
        input[field] = value.slice(0, MAX_LENGTH)
    }
    if (!input.content.trim()) return { status: 400, data: 'Bad Request: content is empty' }
    if (!isKind(input.kind)) return { status: 400, data: 'Bad Request: kind' }

    return { status: 201, data: designService.addDesignNote(input) }
}

export const update: Handler = (request) => {
    const { id, kind, content } = (request.data ?? {}) as Record<string, unknown>
    if (typeof id !== 'string' || !id) return { status: 400, data: 'Bad Request: id' }
    if (typeof kind !== 'string' || !isKind(kind)) return { status: 400, data: 'Bad Request: kind' }
    if (typeof content !== 'string' || !content.trim()) return { status: 400, data: 'Bad Request: content' }

    if (!designService.updateDesignNote(id, kind, content.slice(0, MAX_LENGTH))) {
        return { status: 404, data: `Not Found: design ${id}` }
    }
    return { status: 200, data: id }
}

export const remove: Handler = (request) => {
    const id = request.params?.id
    if (!id) return { status: 400, data: 'Bad Request: id' }
    if (!designService.deleteDesignNote(id)) return { status: 404, data: `Not Found: design ${id}` }
    return { status: 200, data: id }
}
