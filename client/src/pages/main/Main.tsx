import Header from './layouts/Header.tsx'
import Menu from './layouts/Menu.tsx'
import Content from './layouts/Content.tsx'
import Footer from './layouts/Footer.tsx'

/** 메인 페이지. */
function Main() {
  return (
    /*
     * 페이지 최소 높이 = 화면 높이 + Footer 높이(2.5rem) - Footer가 보일 폭(2rem).
     * 내용이 없을 때 Footer 윗부분 2rem만 화면 하단에 보인다. Footer 높이를 바꾸면 여기도 바꾼다.
     */
    <div className="flex min-h-[calc(100vh+0.5rem)] flex-col">
      {/* Header와 Menu는 스크롤해도 항상 화면 위에 고정된다. */}
      <div className="sticky top-0 z-10">
        <Header />
        <Menu />
      </div>
      <Content />
      <Footer />
    </div>
  )
}

export default Main
