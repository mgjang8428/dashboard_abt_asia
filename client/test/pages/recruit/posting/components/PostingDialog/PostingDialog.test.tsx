import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ConflictDialog from '../../../../../../src/pages/recruit/posting/components/PostingDialog/components/ConflictDialog.tsx'
import CopyNotice from '../../../../../../src/pages/recruit/posting/components/PostingDialog/components/CopyNotice.tsx'
import UnsavedDialog from '../../../../../../src/pages/recruit/posting/components/PostingDialog/components/UnsavedDialog.tsx'
import { usePostingDialog } from '../../../../../../src/pages/recruit/posting/components/PostingDialog/hooks/usePostingDialog.ts'
import PostingDialog from '../../../../../../src/pages/recruit/posting/components/PostingDialog/PostingDialog.tsx'
import { longHtml } from '../../../../../support/longHtml.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const auth = vi.hoisted(() => ({ me: { is_admin: true } }))
const recruit = vi.hoisted(() => ({ state: {} as Record<string, unknown> }))
vi.mock('../../../../../../src/store/auth/authStore.ts', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
vi.mock('../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

function setState(changes: Record<string, unknown> = {}) {
  recruit.state = {
    bodyState: 'ready',
    bodyError: null,
    bodyHtml: '<p>본문A</p>',
    editDraft: null,
    savingBody: false,
    saveError: null,
    asking: null,
    ...changes,
  }
}

const render = (isAdmin = true, link: string | null = 'https://example.com/a') => {
  auth.me = { is_admin: isAdmin }
  return renderToStaticMarkup(<PostingDialog title="공고 A" link={link} />)
}

const button = (html: string, name: string) => html.match(new RegExp(`<button[^>]*>${name}</button>`))?.[0]

describe('PostingDialog', () => {
  beforeEach(() => setState())
  afterEach(() => vi.unstubAllGlobals())

  it('관리자의 창에는 채용 사이트 링크, HTML 복사, 수정, 본문이 있다', () => {
    const html = render()

    for (const text of ['공고 내용', '공고 A', '채용 사이트에서 보기', 'HTML 복사', '수정', 'aria-label="닫기"', '<iframe']) {
      expect(html).toContain(text)
    }
    expect(html).toContain('target="_blank" rel="noopener noreferrer"')
  })

  it('관리자가 아니면 HTML 복사와 수정이 없다', () => {
    const html = render(false)

    expect(html).toContain('채용 사이트에서 보기')
    expect(html).toContain('<iframe')
    expect(button(html, 'HTML 복사')).toBeUndefined()
    expect(button(html, '수정')).toBeUndefined()
  })

  it('링크가 없으면 채용 사이트에서 보기가 없다', () => {
    expect(render(true, null)).not.toContain('채용 사이트에서 보기')
  })

  it.each(['loading', 'error'])('본문이 %s 상태면 HTML 복사와 수정을 막는다', (bodyState) => {
    setState({ bodyState, bodyHtml: null })
    const html = render()

    expect(button(html, 'HTML 복사')).toContain('disabled=""')
    expect(button(html, '수정')).toContain('disabled=""')
  })

  it('본문이 비면 안내 글이 나오고, 내용 작성은 관리자에게만 있다', () => {
    setState({ bodyHtml: ' \n ' })

    const admin = render()
    expect(admin).toContain('아직 공고 내용이 없어요')
    expect(button(admin, '내용 작성')).toBeDefined()
    expect(button(admin, 'HTML 복사')).toBeUndefined()
    expect(button(admin, '수정')).toBeUndefined()

    const viewer = render(false)
    expect(viewer).toContain('아직 공고 내용이 없어요')
    expect(viewer).not.toContain('내용 작성')
  })

  it('수정 화면에는 HTML 칸, 미리보기, 글자 수, 취소, 저장만 있다', () => {
    setState({ editDraft: 'a'.repeat(1240) })
    const html = render()

    for (const text of ['공고 수정', '<textarea', 'title="미리보기"', '1,240 / 45,000자', '취소', '저장']) {
      expect(html).toContain(text)
    }
    for (const text of ['채용 사이트에서 보기', 'HTML 복사', '이미지 넣기']) {
      expect(html).not.toContain(text)
    }
    expect(html).toContain('sandbox="allow-popups allow-popups-to-escape-sandbox"')
    expect(button(html, '저장')).not.toContain('disabled=""')
  })

  it('45,000자는 저장할 수 있고 45,001자는 저장을 막는다', () => {
    setState({ editDraft: longHtml(45000) })
    expect(button(render(), '저장')).not.toContain('disabled=""')

    setState({ editDraft: longHtml(45001) })
    const html = render()
    expect(html).toContain('45,001 / 45,000자')
    expect(button(html, '저장')).toContain('disabled=""')
  })

  it('저장하는 동안 입력과 버튼을 막는다', () => {
    setState({ editDraft: '<p>a</p>', savingBody: true })
    const html = render()

    expect(html).toMatch(/<textarea[^>]*disabled=""/)
    expect(button(html, '취소')).toContain('disabled=""')
    expect(button(html, '저장 중...')).toContain('disabled=""')
    expect(html).toMatch(/aria-label="닫기"[^>]*disabled=""/)
  })

  it('저장에 실패하면 입력한 내용과 이유를 함께 보여준다', () => {
    setState({ editDraft: '<p>고친 내용</p>', saveError: '저장 실패 이유' })
    const html = render()

    expect(html).toContain('&lt;p&gt;고친 내용&lt;/p&gt;</textarea>')
    expect(html).toContain('저장 실패 이유')
  })

  it('확인 창의 글과 버튼', () => {
    const unsaved = renderToStaticMarkup(<UnsavedDialog onClose={() => {}} onKeep={() => {}} />)
    for (const text of ['저장하지 않고 닫을까요?', '고친 내용이 사라져요.', '>닫기</button>', '>계속 수정</button>']) {
      expect(unsaved).toContain(text)
    }

    const conflict = renderToStaticMarkup(<ConflictDialog draft="<p/>" onShowLatest={() => {}} onKeep={() => {}} />)
    for (const text of [
      '다른 관리자가 먼저 수정했어요',
      '내가 고친 내용을 복사해 두고, 최신 내용을 불러와 주세요.',
      '>내 HTML 복사</button>',
      '>최신 내용 보기</button>',
    ]) {
      expect(conflict).toContain(text)
    }
  })

  it('복사하면 알림을, 복사가 막히면 안내와 선택할 글을 보여준다', () => {
    expect(renderToStaticMarkup(<CopyNotice status="copied" text="<p/>" />)).toContain('✓ HTML을 복사했어요')

    const manual = renderToStaticMarkup(<CopyNotice status="manual" text="<p/>" />)
    expect(manual).toContain('Ctrl+C로 복사해 주세요')
    expect(manual).toContain('&lt;p/&gt;</textarea>')
  })

  it('HTML 복사는 저장된 본문 원문을 그대로 복사한다', () => {
    const stored = `\n  ${longHtml()}  \n`
    const writeText = vi.fn(async (_text: string) => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    setState({ bodyHtml: stored })
    let dialog!: ReturnType<typeof usePostingDialog>
    function Probe() {
      dialog = usePostingDialog()
      return null
    }
    renderToStaticMarkup(<Probe />)

    dialog.copyHtml()

    expect(writeText).toHaveBeenCalledOnce()
    expect(writeText.mock.calls[0][0]).toBe(stored)
  })
})
