import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

/** 생성·수정할 수 있는 값의 이름. */
const EMPLOYEE_PROFILE_FIELDS = [
    'employee_no',
    'name',
    'corporation',
    'team',
    'part',
    'joined_on',
    'english_nickname',
    'position',
    'job',
    'category',
] as const satisfies readonly (keyof Employee)[]

/** 직원 정보 중 생성·수정할 수 있는 값. */
type EmployeeProfile = Pick<Employee, (typeof EMPLOYEE_PROFILE_FIELDS)[number]>

/** 직원. 임의 사용자도 사번 없이 여기에 등록한다. */
export class Employee {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly employee_id: number | null
    /** 사번. 임의 사용자면 빈 문자열. */
    employee_no: string
    name: string
    corporation: string
    team: string
    part: string
    /** 입사일 `YYYY-MM-DD`. 없으면 빈 문자열. */
    joined_on: string
    english_nickname: string
    /** 직책. */
    position: string
    /** 직무. */
    job: string
    /** 구분. */
    category: string
    /** 화면에 보여줄 동기화 경고 사유. 없으면 빈 문자열. 동기화만 바꾸므로 create, update로는 바꿀 수 없다. */
    sync_warning: string
    readonly created_at: string
    updated_at: string
    /** 비어 있으면 유효한 행, 값이 있으면 소프트 삭제된 행. */
    deleted_at: string

    constructor(fields: Fields<Employee>) {
        this.employee_id = fields.employee_id
        this.employee_no = fields.employee_no
        this.name = fields.name
        this.corporation = fields.corporation
        this.team = fields.team
        this.part = fields.part
        this.joined_on = fields.joined_on
        this.english_nickname = fields.english_nickname
        this.position = fields.position
        this.job = fields.job
        this.category = fields.category
        this.sync_warning = fields.sync_warning
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 저장할 새 직원을 만든다. 문자열 값은 앞뒤 공백을 지운다. 사번이 있는데 이름이 없으면 에러를 낸다. */
    static create(profile: EmployeeProfile, at: string): Employee {
        const employee = new Employee({
            ...normalizeProfile(profile),
            employee_id: null,
            sync_warning: '',
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
        employee.assertValid()
        return employee
    }

    /** 넘긴 값만 바꾸고 수정 시각을 기록한다. 바뀐 값이 없으면 그대로 두고 false를 반환한다. */
    update(changes: Partial<EmployeeProfile>, at: string): boolean {
        const next = normalizeProfile({ ...this, ...changes })
        if (EMPLOYEE_PROFILE_FIELDS.every((field) => this[field] === next[field])) {
            return false
        }
        Object.assign(this, next)
        this.assertValid()
        this.updated_at = at
        return true
    }

    /** 동기화 경고를 바꾸고 수정 시각을 기록한다. 동기화만 쓴다. 이미 같으면 그대로 두고 false를 반환한다. */
    changeSyncWarning(warning: string, at: string): boolean {
        if (this.sync_warning === warning) {
            return false
        }
        this.sync_warning = warning
        this.updated_at = at
        return true
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }

    /** 삭제 시각을 비우고 수정 시각을 기록한다. 삭제되지 않은 직원이면 에러를 낸다. */
    restore(at: string): void {
        if (this.isActive()) {
            throw new DomainError(`삭제되지 않은 직원입니다: ${this.employee_id}`)
        }
        this.assertValid()
        this.deleted_at = ''
        this.updated_at = at
    }

    /** 삭제되지 않은 직원인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 임의 사용자(사번 없이 관리자가 등록한 사람)인지 확인한다. */
    isCustom(): boolean {
        return this.employee_no === ''
    }

    /** 직원 한 명만 보고 알 수 있는 규칙을 확인한다. 사번이 있으면 이름은 필수다. 임의 사용자는 이름을 모른 채 등록할 수 있다. */
    private assertValid(): void {
        if (this.name === '' && !this.isCustom()) {
            throw new DomainError('성명은 필수입니다')
        }
    }
}

/** 문자열 값의 앞뒤 공백을 지운다. */
function normalizeProfile(profile: EmployeeProfile): EmployeeProfile {
    return {
        employee_no: profile.employee_no.trim(),
        name: profile.name.trim(),
        corporation: profile.corporation.trim(),
        team: profile.team.trim(),
        part: profile.part.trim(),
        joined_on: profile.joined_on.trim(),
        english_nickname: profile.english_nickname.trim(),
        position: profile.position.trim(),
        job: profile.job.trim(),
        category: profile.category.trim(),
    }
}
