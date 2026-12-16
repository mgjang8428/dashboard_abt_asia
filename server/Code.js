/**
 * 웹앱 진입점: 루트의 index.html 을 렌더링한다.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('dist/index.html')
    .setTitle('Dashboard - Abt Asia (test)');
}