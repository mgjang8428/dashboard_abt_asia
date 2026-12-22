import type { AccountService } from '../../account/service/accountService.ts'
import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import { toUserResult, type CreateUserCommand, type UpdateUserCommand, type UserResult } from '../dto/userDto.ts'
import { User } from '../entity/user.ts'
import type { UserRepository } from '../repository/userRepository.ts'

export interface UserServiceDeps {
    userRepository: UserRepository
    accountService: AccountService
    lock: Lock
    now: () => Date
}

export class UserService {
    private readonly userRepository: UserRepository
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ userRepository, accountService, lock, now }: UserServiceDeps) {
        this.userRepository = userRepository
        this.accountService = accountService
        this.lock = lock
        this.now = now
    }

    /** 새 사용자를 만든다. 이름이 없거나, 없는 계정이거나, 계정 번호·사번이 중복이면 에러를 낸다. */
    create(command: CreateUserCommand): UserResult {
        return this.lock.run(() => {
            const user = User.create(command, this.timestamp())
            this.assertAccountExists(user)
            this.assertProfileUnique(user)
            return toUserResult(this.userRepository.insert(user))
        })
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByNum(userNum: number): UserResult | null {
        return this.toResult(this.userRepository.findByNum(userNum))
    }

    /** 연결된 계정 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByAccountNum(accountNum: number): UserResult | null {
        return this.toResult(this.userRepository.findByAccountNum(accountNum))
    }

    /** 넘긴 값만 수정한다. 바뀐 값이 없으면 저장하지 않는다. 계정은 바꿀 때만 있는지 확인한다. */
    update(userNum: number, command: UpdateUserCommand): UserResult {
        return this.lock.run(() => {
            const user = this.getActive(userNum)
            const previousAccountNum = user.account_num
            if (!user.update(command, this.timestamp())) {
                return toUserResult(user)
            }
            if (user.account_num !== previousAccountNum) {
                this.assertAccountExists(user)
            }
            this.assertProfileUnique(user)
            this.userRepository.update(user)
            return toUserResult(user)
        })
    }

    /** 행은 남기고 삭제 상태로 바꾼다. */
    softDelete(userNum: number): UserResult {
        return this.lock.run(() => {
            const user = this.getActive(userNum)
            user.softDelete(this.timestamp())
            this.userRepository.update(user)
            return toUserResult(user)
        })
    }

    /** 삭제된 사용자를 되살린다. 그 사이 계정이 삭제됐거나 중복이 생겼으면 에러를 낸다. */
    restore(userNum: number): UserResult {
        return this.lock.run(() => {
            const user = this.getWithDeleted(userNum)
            user.restore(this.timestamp())
            this.assertAccountExists(user)
            this.assertProfileUnique(user)
            this.userRepository.update(user)
            return toUserResult(user)
        })
    }

    /** 삭제된 사용자까지 포함해 가져온다. 없으면 에러를 낸다. */
    private getWithDeleted(userNum: number): User {
        const user = this.userRepository.findByNumWithDeleted(userNum)
        if (!user) {
            throw new DomainError(`사용자가 없습니다: ${userNum}`)
        }
        return user
    }

    /** 삭제되지 않은 사용자를 가져온다. 없거나 삭제됐으면 에러를 낸다. */
    private getActive(userNum: number): User {
        const user = this.getWithDeleted(userNum)
        if (!user.isActive()) {
            throw new DomainError(`삭제된 사용자입니다: ${userNum}`)
        }
        return user
    }

    /** 연결할 계정이 없거나 삭제됐으면 에러를 낸다. 계정이 없는 사용자는 통과한다. */
    private assertAccountExists(user: User): void {
        if (user.account_num !== null && !this.accountService.findByNum(user.account_num)) {
            throw new DomainError(`연결할 계정이 없습니다: ${user.account_num}`)
        }
    }

    /** 계정 번호나 사번을 이미 다른 사용자가 쓰고 있으면 에러를 낸다. 자기 자신은 중복으로 보지 않는다. */
    private assertProfileUnique(user: User): void {
        const sameAccount = user.account_num === null ? null : this.userRepository.findByAccountNum(user.account_num)
        if (sameAccount && sameAccount.user_num !== user.user_num) {
            throw new DomainError(`이미 다른 사용자에 연결된 account_num입니다: ${user.account_num}`)
        }
        const sameEmployee = this.userRepository.findByEmployeeNo(user.employee_no)
        if (sameEmployee && sameEmployee.user_num !== user.user_num) {
            throw new DomainError(`이미 사용 중인 employee_no입니다: ${user.employee_no}`)
        }
    }

    private toResult(user: User | null): UserResult | null {
        return user && toUserResult(user)
    }

    /** 현재 시각 문자열. */
    private timestamp(): string {
        return formatDateTime(this.now())
    }
}
