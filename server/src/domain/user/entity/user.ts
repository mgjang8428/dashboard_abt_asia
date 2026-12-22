import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

/** 사용자 정보 중 생성·수정할 수 있는 값. */
export interface UserProfile {
    /** 연결된 계정 번호. 계정이 없으면 null. */
    account_num: number | null
    /** 사번. 직원이 아니면 빈 문자열. */
    employee_no: string
    name: string
    english_name: string
    corporation: string
    work_location: string
    team: string
    part: string
    position: string
    job: string
    employment_type: string
    /** 그룹입사일 `YYYY-MM-DD`. 없으면 빈 문자열. */
    group_joined_on: string
}

const USER_PROFILE_FIELDS = [
    'account_num',
    'employee_no',
    'name',
    'english_name',
    'corporation',
    'work_location',
    'team',
    'part',
    'position',
    'job',
    'employment_type',
    'group_joined_on',
] as const satisfies readonly (keyof UserProfile)[]

export class User implements UserProfile {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly user_num: number | null
    /** 연결된 계정 번호. 계정이 없으면 null. */
    account_num: number | null
    /** 사번. 직원이 아니면 빈 문자열. */
    employee_no: string
    name: string
    english_name: string
    corporation: string
    work_location: string
    team: string
    part: string
    position: string
    job: string
    employment_type: string
    /** 그룹입사일 `YYYY-MM-DD`. 없으면 빈 문자열. */
    group_joined_on: string
    readonly created_at: string
    updated_at: string
    /** 비어 있으면 유효한 행, 값이 있으면 소프트 삭제된 행. */
    deleted_at: string

    constructor(fields: Fields<User>) {
        this.user_num = fields.user_num
        this.account_num = fields.account_num
        this.employee_no = fields.employee_no
        this.name = fields.name
        this.english_name = fields.english_name
        this.corporation = fields.corporation
        this.work_location = fields.work_location
        this.team = fields.team
        this.part = fields.part
        this.position = fields.position
        this.job = fields.job
        this.employment_type = fields.employment_type
        this.group_joined_on = fields.group_joined_on
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 저장할 새 사용자를 만든다. 문자열 값은 앞뒤 공백을 지운다. 이름이 없으면 에러를 낸다. */
    static create(profile: UserProfile, at: string): User {
        const user = new User({
            ...normalizeProfile(profile),
            user_num: null,
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
        user.assertValid()
        return user
    }

    /** 넘긴 값만 바꾸고 수정 시각을 기록한다. 바뀐 값이 없으면 그대로 두고 false를 반환한다. */
    update(changes: Partial<UserProfile>, at: string): boolean {
        const next = normalizeProfile({ ...this, ...changes })
        if (USER_PROFILE_FIELDS.every((field) => this[field] === next[field])) {
            return false
        }
        Object.assign(this, next)
        this.assertValid()
        this.updated_at = at
        return true
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }

    /** 삭제 시각을 비우고 수정 시각을 기록한다. 삭제되지 않은 사용자면 에러를 낸다. */
    restore(at: string): void {
        if (this.isActive()) {
            throw new DomainError(`삭제되지 않은 사용자입니다: ${this.user_num}`)
        }
        this.assertValid()
        this.deleted_at = ''
        this.updated_at = at
    }

    /** 삭제되지 않은 사용자인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 사용자 한 명만 보고 알 수 있는 규칙을 확인한다. 이름은 필수다. */
    private assertValid(): void {
        if (this.name === '') {
            throw new DomainError('name은 필수입니다')
        }
    }
}

/** 문자열 값의 앞뒤 공백을 지운다. */
function normalizeProfile(profile: UserProfile): UserProfile {
    return {
        account_num: profile.account_num,
        employee_no: profile.employee_no.trim(),
        name: profile.name.trim(),
        english_name: profile.english_name.trim(),
        corporation: profile.corporation.trim(),
        work_location: profile.work_location.trim(),
        team: profile.team.trim(),
        part: profile.part.trim(),
        position: profile.position.trim(),
        job: profile.job.trim(),
        employment_type: profile.employment_type.trim(),
        group_joined_on: profile.group_joined_on.trim(),
    }
}
