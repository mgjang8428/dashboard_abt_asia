import { DomainError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { RoleResult } from '../../role/dto/roleDto.ts'
import type { RoleService } from '../../role/service/roleService.ts'
import {
    toMenuAccessResult, type MenuAccessResult, type MenuViewerQuery, type UpdateMenuAccessCommand,
} from '../dto/settingDto.ts'
import { MENU_LABELS, MENU_ROLE_IDS, MENUS, canViewMenu, isMenu, isMenuRole, type Menu } from '../entity/menuAccess.ts'
import type { SettingRepository } from '../repository/settingRepository.ts'

export interface MenuAccessServiceDeps {
    settingRepository: SettingRepository
    roleService: RoleService
    logger: Logger
}

export class MenuAccessService {
    private readonly settingRepository: SettingRepository
    private readonly roleService: RoleService
    private readonly logger: Logger

    constructor({ settingRepository, roleService, logger }: MenuAccessServiceDeps) {
        this.settingRepository = settingRepository
        this.roleService = roleService
        this.logger = logger
    }

    /** 메뉴를 정하는 권한 모두의 메뉴. */
    findAll(): MenuAccessResult[] {
        return this.toResults(this.roleService.findAll())
    }

    canView({ is_admin, role_id }: MenuViewerQuery, menu: Menu): boolean {
        return canViewMenu(is_admin, role_id, menu, (roleId, name) => this.settingRepository.findMenuAccess(roleId, name))
    }

    /** 볼 수 있는 메뉴를 화면에 보이는 순서로 찾는다. */
    findViewableMenus(viewer: MenuViewerQuery): Menu[] {
        return MENUS.filter((menu) => this.canView(viewer, menu))
    }

    /** 바뀐 것이 있을 때만 저장하고 로그를 남긴다. 값마다 따로 저장하므로 잠그지 않는다. */
    update({ role_id, menu, enabled }: UpdateMenuAccessCommand): MenuAccessResult[] {
        if (!isMenuRole(role_id)) {
            throw new DomainError('메뉴를 바꿀 수 없는 권한입니다')
        }
        if (!isMenu(menu)) {
            throw new DomainError('없는 메뉴입니다')
        }
        // 저장한 뒤에 권한 탭을 읽다 실패하면 값만 바뀌고 로그가 남지 않으므로 먼저 읽는다
        const roles = this.roleService.findAll()
        const access = this.settingRepository.findMenuAccess(role_id, menu)
        if (access.update(enabled)) {
            this.settingRepository.updateMenuAccess(access)
            const roleName = roles.find((role) => role.role_id === role_id)?.name ?? `권한 ${role_id}번`
            this.logger.warn(`메뉴 접근 변경: ${roleName}, ${MENU_LABELS[menu]} ${enabled ? '켬' : '끔'}`)
        }
        return this.toResults(roles)
    }

    /** 권한 탭의 이름을 붙여 메뉴를 정하는 권한의 메뉴를 만든다. */
    private toResults(roles: RoleResult[]): MenuAccessResult[] {
        return MENU_ROLE_IDS.map((roleId) => toMenuAccessResult(
            roleId,
            roles.find((role) => role.role_id === roleId)?.name ?? null,
            MENUS.map((menu) => this.settingRepository.findMenuAccess(roleId, menu)),
        ))
    }
}
