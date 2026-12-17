export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
    return HtmlService.createHtmlOutputFromFile('dist/index.html')
        .setTitle('Dashboard - Abt Asia (test1)')
}

interface ApiRequest {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE'
    url: string
    params?: Record<string, string>
    data?: unknown
}

interface ApiResponse {
    status: number
    data: unknown
}

export function serverApi(request: ApiRequest): ApiResponse {
    const route = `${request.method} ${request.url}`

    try {
        switch (route) {
            case 'GET /health':
                return { status: 200, data: 'OK' }
            default:
                return { status: 404, data: `Not Found: ${route}` }
        }
    } catch (error) {
        return { status: 500, data: `Internal Server Error: ${error}` }
    }
}