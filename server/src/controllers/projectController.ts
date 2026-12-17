import { createProject, getProjects } from '../services/projectService.ts'
import type { CreateProjectInput } from '../services/projectService.ts'
import type { Handler } from '../types.ts'

export const list: Handler = () => {
    return { status: 200, data: getProjects() }
}

export const create: Handler = (request) => {
    const body = request.data as Partial<CreateProjectInput> | undefined

    if (!body?.name) {
        return { status: 400, data: 'name은 필수입니다' }
    }

    return { status: 201, data: createProject({ name: body.name }) }
}
