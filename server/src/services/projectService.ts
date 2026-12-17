export interface Project {
    id: string
    name: string
}

export interface CreateProjectInput {
    name: string
}

// TODO: 실제 데이터 소스에서 읽도록 교체
export function getProjects(): Project[] {
    return [{ id: '1', name: '샘플 프로젝트' }]
}

// TODO: 실제 데이터 소스에 저장하도록 교체 (현재는 저장하지 않음)
export function createProject(input: CreateProjectInput): Project {
    return { id: Utilities.getUuid(), name: input.name }
}
