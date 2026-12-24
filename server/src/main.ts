import { filterConfig } from './config/filterConfig.ts'
import { runFilterChain } from './api/filter/filterChain.ts'
import type { ApiRequest, ApiResponse } from './api/types.ts'

/** 웹앱에 접속하면 화면(index.html)을 돌려준다. */
export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
    return HtmlService.createHtmlOutputFromFile('dist/index.html')
        .setTitle('Dashboard - Abt Asia')
}

/** client의 모든 API 요청은 필터 체인을 거쳐 controller로 간다. 필터 목록은 config/filterConfig.ts에 있다. */
export function serverApi(request: ApiRequest): ApiResponse {
    return runFilterChain(request, filterConfig)
}
