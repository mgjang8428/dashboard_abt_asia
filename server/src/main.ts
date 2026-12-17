export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
    return HtmlService.createHtmlOutputFromFile('dist/index.html')
        .setTitle('Dashboard - Abt Asia (test1)')
}