import * as postingController from '../controller/postingController.ts'
import type { Routes } from '../types.ts'

export const postingRoutes: Routes = {
    'GET /postings': postingController.getAll,
    'GET /postings/board': postingController.getBoard,
    'GET /postings/boards': postingController.getBoards,
    'GET /postings/body': postingController.getBody,
}
