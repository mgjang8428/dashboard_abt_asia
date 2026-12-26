import type { Fields } from '../../../common/fields.ts'

/** RAW 인사 명부의 한 행. 읽기만 한다. */
export class RawEmployee {
    /** 시트의 실제 행 번호. */
    readonly row_number: number
    readonly employee_no: string
    readonly name: string
    readonly corporation: string
    readonly english_nickname: string
    readonly team: string
    readonly part: string
    readonly position: string
    readonly job: string
    readonly category: string
    readonly joined_on: string
    /** 적힌 그대로의 값. 비었거나 형식이 잘못됐을 수 있다. */
    readonly email: string

    constructor(fields: Fields<RawEmployee>) {
        this.row_number = fields.row_number
        this.employee_no = fields.employee_no
        this.name = fields.name
        this.corporation = fields.corporation
        this.english_nickname = fields.english_nickname
        this.team = fields.team
        this.part = fields.part
        this.position = fields.position
        this.job = fields.job
        this.category = fields.category
        this.joined_on = fields.joined_on
        this.email = fields.email
    }
}

/** RAW 퇴사자명부의 한 행. 퇴사했는지 판단하는 데만 쓴다. */
export class RawRetiredEmployee {
    readonly row_number: number
    readonly employee_no: string

    constructor(fields: Fields<RawRetiredEmployee>) {
        this.row_number = fields.row_number
        this.employee_no = fields.employee_no
    }
}
