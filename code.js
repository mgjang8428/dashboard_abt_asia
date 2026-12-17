/**
 * index.html 렌더링
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('dist/index.html')
    .setTitle('Dashboard - Abt Asia (test)');
}