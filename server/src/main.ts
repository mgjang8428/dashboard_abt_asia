import { routes } from './routes/index.ts'
import type { ApiRequest, ApiResponse } from './types.ts'

export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
    return HtmlService.createHtmlOutputFromFile('dist/index.html')
        .setTitle('Dashboard - Abt Asia (test1)')
}

export function serverApi(request: ApiRequest): ApiResponse {
    const route = `${request.method} ${request.url}`
    const handler = routes[route]

    if (!handler) {
        return { status: 404, data: `Not Found: ${route}` }
    }

    try {
        return handler(request)
    } catch (error) {
        return { status: 500, data: `Internal Server Error: ${error}` }
    }
}
