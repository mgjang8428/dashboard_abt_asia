import type { RawSheetClient, RawTab } from '../../../common/sheet/rawSheetClient.ts'
import type { RawEmployee, RawRetiredEmployee } from '../entity/rawEmployee.ts'
import { RAW_EMPLOYEE_HEADERS, RAW_RETIRED_EMPLOYEE_HEADERS, type RawEmployeeMapper } from './mapper/rawEmployeeMapper.ts'

/** 탭 이름을 적어 두는 스크립트 속성과, 속성이 없을 때의 탭 이름. */
const EMPLOYEE_TAB: RawTab = { sheetNameProperty: 'RAW_EMPLOYEE_SHEET', defaultSheetName: '인사_명부' }
const RETIRED_EMPLOYEE_TAB: RawTab = { sheetNameProperty: 'RAW_RETIRED_EMPLOYEE_SHEET', defaultSheetName: '인사_퇴사자명부' }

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
        return this.rawSheetClient.read(EMPLOYEE_TAB, RAW_EMPLOYEE_HEADERS).rows.map((row) => this.rawEmployeeMapper.toEntity(row))
    }

    /** 퇴사자명부의 모든 행. */
    findAllRetired(): RawRetiredEmployee[] {
        return this.rawSheetClient.read(RETIRED_EMPLOYEE_TAB, RAW_RETIRED_EMPLOYEE_HEADERS).rows
            .map((row) => this.rawEmployeeMapper.toRetiredEntity(row))
    }
}
