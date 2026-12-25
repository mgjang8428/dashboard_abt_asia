import type { RawSheetClient } from '../../../common/sheet/rawSheetClient.ts'
import type { RawEmployee, RawRetiredEmployee } from '../entity/rawEmployee.ts'
import { RAW_EMPLOYEE_HEADERS, RAW_RETIRED_EMPLOYEE_HEADERS, type RawEmployeeMapper } from './mapper/rawEmployeeMapper.ts'

/** 탭 이름을 적어 두는 스크립트 속성. */
const RAW_EMPLOYEE_SHEET = 'RAW_EMPLOYEE_SHEET'
const RAW_RETIRED_EMPLOYEE_SHEET = 'RAW_RETIRED_EMPLOYEE_SHEET'

export interface RawEmployeeRepositoryDeps {
    rawSheetClient: RawSheetClient
    rawEmployeeMapper: RawEmployeeMapper
}

/** RAW의 직원 명부. 원본이라 읽기만 한다. */
export class RawEmployeeRepository {
    private readonly rawSheetClient: RawSheetClient
    private readonly rawEmployeeMapper: RawEmployeeMapper

    constructor({ rawSheetClient, rawEmployeeMapper }: RawEmployeeRepositoryDeps) {
        this.rawSheetClient = rawSheetClient
        this.rawEmployeeMapper = rawEmployeeMapper
    }

    /** 인사 명부의 모든 행. */
    findAll(): RawEmployee[] {
        return this.rawSheetClient.read(RAW_EMPLOYEE_SHEET, RAW_EMPLOYEE_HEADERS).rows.map((row) => this.rawEmployeeMapper.toEntity(row))
    }

    /** 퇴사자명부의 모든 행. */
    findAllRetired(): RawRetiredEmployee[] {
        return this.rawSheetClient.read(RAW_RETIRED_EMPLOYEE_SHEET, RAW_RETIRED_EMPLOYEE_HEADERS).rows
            .map((row) => this.rawEmployeeMapper.toRetiredEntity(row))
    }
}
