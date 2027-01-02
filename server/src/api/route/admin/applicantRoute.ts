import * as applicantController from '../../controller/admin/applicantController.ts'
import type { Routes } from '../../types.ts'

export const applicantRoutes: Routes = {
    'POST /admin/applicants': applicantController.create,
    'POST /admin/applicants/recommend': applicantController.recommend,
    'PUT /admin/applicants': applicantController.update,
    'PUT /admin/applicants/memo': applicantController.updateMemo,
    'DELETE /admin/applicants': applicantController.remove,
    'PUT /admin/applicants/stage': applicantController.move,
    'POST /admin/applicants/extract': applicantController.extract,
}
