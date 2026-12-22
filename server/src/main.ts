import { routes } from './route/index.ts'
import type { ApiRequest, ApiResponse } from './types.ts'

/** 웹앱에 접속하면 화면(index.html)을 돌려준다. */
export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
    return HtmlService.createHtmlOutputFromFile('dist/index.html')
        .setTitle('Dashboard - Abt Asia')
}

/** client의 API 요청을 맞는 controller로 보낸다. 라우트가 없으면 404, 에러가 나면 500. */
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
