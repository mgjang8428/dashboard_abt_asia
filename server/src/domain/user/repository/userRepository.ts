import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { User } from '../entity/user.ts'
import type { UserMapper } from './mapper/userMapper.ts'

export interface UserRepositoryDeps {
    userSheet: SheetClient
    userMapper: UserMapper
}

export class UserRepository {
    private readonly userSheet: SheetClient
    private readonly userMapper: UserMapper

    constructor({ userSheet, userMapper }: UserRepositoryDeps) {
        this.userSheet = userSheet
        this.userMapper = userMapper
    }

    /** 다음 user_num을 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(user: User): User {
        return this.userMapper.toEntity(this.userSheet.insert('user_num', this.userMapper.toRecord(user)))
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByNum(userNum: number): User | null {
        return this.findActive((user) => user.user_num === userNum)
    }

    /** 삭제된 사용자까지 포함해 번호로 찾는다. 없으면 null. */
    findByNumWithDeleted(userNum: number): User | null {
        return this.findAll().find((user) => user.user_num === userNum) ?? null
    }

    /** 연결된 계정 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByAccountNum(accountNum: number): User | null {
        return this.findActive((user) => user.account_num === accountNum)
    }

    /** 사번으로 찾는다. 없거나 삭제됐으면 null. */
    findByEmployeeNo(employeeNo: string): User | null {
        return employeeNo === '' ? null : this.findActive((user) => user.employee_no === employeeNo)
    }

    /** user_num이 같은 행을 덮어쓴다. */
    update(user: User): void {
        this.userSheet.update('user_num', this.userMapper.toRecord(user))
    }

    /** 삭제된 사용자까지 포함해 모두 읽는다. */
    private findAll(): User[] {
        return this.userSheet.read().rows.map((row) => this.userMapper.toEntity(row.record))
    }

    /** 삭제되지 않은 사용자 중 조건에 맞는 첫 번째를 찾는다. */
    private findActive(match: (user: User) => boolean): User | null {
        return this.findAll().find((user) => user.isActive() && match(user)) ?? null
    }
}
