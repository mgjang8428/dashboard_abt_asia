/**
 * 웹앱 진입점: 루트의 index.html 을 렌더링한다.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('dist/index.html')
    .setTitle('Dashboard - Abt Asia (test)');
}

/**
 * 클라이언트에서 google.script.run 으로 호출하는 테스트용 함수.
 */
function ping(name) {
  return {
    message: '2번째 T: pong' + (name ? ', ' + name : ''),
    serverTime: new Date().toISOString(),
  };
}
