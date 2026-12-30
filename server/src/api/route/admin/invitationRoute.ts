import * as invitationController from '../../controller/admin/invitationController.ts'
import type { Routes } from '../../types.ts'

export const invitationRoutes: Routes = {
    'POST /admin/invitations': invitationController.create,
    'GET /admin/invitations/candidates': invitationController.findCandidates,
    'DELETE /admin/invitations': invitationController.remove,
}
