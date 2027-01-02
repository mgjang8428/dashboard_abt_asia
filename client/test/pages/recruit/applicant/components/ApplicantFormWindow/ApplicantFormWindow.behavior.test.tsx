import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openPdfPreview, type PdfPreview as Preview } from '../../../../../../src/model/recruit/pdfPreview.ts'
import ApplicantFormWindow from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/ApplicantFormWindow.tsx'
import ApplicantDialog from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/components/ApplicantDialog.tsx'
import PdfPreview from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/components/PdfPreview.tsx'
import SkillInput from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/components/SkillInput.tsx'
import { useOpenResume } from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/hooks/useOpenResume.ts'
import { usePdfPage } from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/hooks/usePdfPage.ts'
import { useResumeFocus } from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/hooks/useResumeFocus.ts'
import type { ApplicantFormModel } from '../../../../../../src/pages/recruit/applicant/hooks/useApplicantForm.ts'

// 화면 도구 없이 훅을 부르려고 React의 훅을 작은 가짜로 바꾼다. draw가 한 번의 렌더링이다
const hooks = vi.hoisted(() => {
  interface Effect { deps?: unknown[]; cleanup?: void | (() => void) }
  let slots: unknown[] = []
  let cursor = 0
  let pending: (() => void)[] = []
  const slot = <T,>(initial: () => T): [T, number] => {
    const index = cursor++
    if (!(index in slots)) slots[index] = initial()
    return [slots[index] as T, index]
  }
  return {
    useState(initial: unknown) {
      const [value, index] = slot(() => initial)
      return [value, (next: unknown) => (slots[index] = next)]
    },
    useRef: (initial: unknown) => slot(() => ({ current: initial }))[0],
    useCallback: (callback: unknown) => callback,
    useEffect(effect: () => void | (() => void), deps?: unknown[]) {
      const [state] = slot<Effect>(() => ({}))
      if (state.deps && deps && deps.every((dep, at) => dep === state.deps![at])) return
      state.deps = deps
      pending.push(() => {
        state.cleanup?.()
        state.cleanup = effect()
      })
    },
    draw<T>(render: () => T): T {
      cursor = 0
      const result = render()
      pending.splice(0).forEach((run) => run())
      return result
    },
    unmount() {
      for (const item of slots) (item as Partial<Effect> | null)?.cleanup?.()
      slots = []
    },
    reset() {
      slots = []
      pending = []
    },
  }
})

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useState: hooks.useState,
  useRef: hooks.useRef,
  useCallback: hooks.useCallback,
  useEffect: hooks.useEffect,
}))
vi.mock('../../../../../../src/model/recruit/pdfPreview.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../../../src/model/recruit/pdfPreview.ts')>()),
  openPdfPreview: vi.fn(),
}))
vi.mock('../../../../../../src/pages/recruit/applicant/hooks/useMediaQuery.ts', () => ({ useMediaQuery: () => false }))

type Props = Record<string, unknown> & { children?: ReactNode }

/** 그리지 않은 요소 나무에서 조건에 맞는 요소를 모두 찾는다. */
function findAll(node: ReactNode, match: (element: ReactElement<Props>) => boolean): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, match))
  if (!isValidElement<Props>(node)) return []
  return [...(match(node) ? [node] : []), ...findAll(node.props.children, match)]
}

const call = (element: ReactElement<Props>, name: string, ...args: unknown[]) =>
  (element.props[name] as (...values: unknown[]) => void)(...args)

beforeEach(() => hooks.reset())
afterEach(() => vi.unstubAllGlobals())

describe('SkillInput', () => {
  it('칸을 벗어나면 알약으로 만들고, ×로 지우면 그 스킬을 빼고 커서를 스킬 칸에 둔다', () => {
    const onCommit = vi.fn()
    const onRemove = vi.fn()
    const focus = vi.fn()
    const tree = hooks.draw(() =>
      SkillInput({ skills: ['포토샵', '일본어'], draft: '영어', disabled: false, marked: false, onType: () => {}, onCommit, onRemove }),
    )
    const [input] = findAll(tree, (element) => element.type === 'input')
    ;(input.props.ref as { current: unknown }).current = { focus }

    call(input, 'onBlur')
    call(findAll(tree, (element) => element.props['aria-label'] === '일본어 빼기')[0], 'onClick')

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledExactlyOnceWith('일본어')
    expect(focus).toHaveBeenCalledTimes(1)
  })
})

describe('닫기', () => {
  const model = (requestClose: () => void) =>
    ({ form: {}, file: null, saving: false, reading: false, error: null, resumeNotes: [], previewFile: null, requestClose }) as unknown as ApplicantFormModel

  it('x와 취소는 닫기를 요청한다', () => {
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() })
    const requestClose = vi.fn()
    const tree = hooks.draw(() =>
      ApplicantFormWindow({
        title: '지원자 등록', postingTitle: '공고', discardTitle: '등록 취소', submitLabel: '등록', savingLabel: '등록하는 중...',
        model: model(requestClose), onClose: () => {},
      }),
    )
    const buttons = findAll(tree, (element) =>
      element.type === 'button' && (element.props['aria-label'] === '닫기' || element.props.children === '취소'))

    expect(buttons).toHaveLength(2)
    buttons.forEach((button) => call(button, 'onClick'))
    expect(requestClose).toHaveBeenCalledTimes(2)
  })

  it('Esc는 바로 닫지 않고 닫기를 요청한다', () => {
    const requestClose = vi.fn()
    const preventDefault = vi.fn()
    const tree = hooks.draw(() => {
      // ref가 비어 있어 창을 여는 effect는 아무것도 하지 않는다
      return ApplicantDialog({ title: '정보 수정', discardTitle: '수정 취소', model: model(requestClose), onClose: () => {}, className: '', children: null })
    })
    const target = {}

    call(findAll(tree, (element) => element.type === 'dialog')[0], 'onCancel', { target, currentTarget: target, preventDefault })

    expect(preventDefault).toHaveBeenCalled()
    expect(requestClose).toHaveBeenCalledTimes(1)
  })
})

describe('useOpenResume', () => {
  it('PDF 형식의 임시 주소를 새 탭에 열고, 파일이 바뀌거나 창이 닫히면 없앤다', () => {
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:a').mockReturnValueOnce('blob:b')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const first = new File(['%PDF-'], 'a.pdf')
    const second = new File(['%PDF-'], 'b.pdf')

    hooks.draw(() => useOpenResume(first))()
    expect(open).toHaveBeenLastCalledWith('blob:a')
    expect((create.mock.calls[0][0] as Blob).type).toBe('application/pdf')

    const openSecond = hooks.draw(() => useOpenResume(second))
    expect(revoke).toHaveBeenLastCalledWith('blob:a')
    openSecond()
    hooks.unmount()

    expect(revoke).toHaveBeenLastCalledWith('blob:b')
    vi.restoreAllMocks()
  })
})

describe('useResumeFocus', () => {
  it('파일을 고르면 파일 바꾸기로, 빼면 파일 선택으로 옮긴다', () => {
    const focus = vi.fn()
    const querySelector = vi.fn(() => ({ focus }))
    const preview = new File(['%PDF-'], 'a.pdf')
    const ref = hooks.draw(() => useResumeFocus(false, null))
    ref.current = { querySelector } as unknown as HTMLFormElement

    hooks.draw(() => useResumeFocus(true, preview))
    expect(querySelector).toHaveBeenLastCalledWith('[aria-label="이력서 파일 바꾸기"]')
    hooks.draw(() => useResumeFocus(false, null))

    expect(querySelector).toHaveBeenLastCalledWith('[aria-label="이력서 파일 선택"]')
    expect(focus).toHaveBeenCalledTimes(2)
  })
})

describe('PdfPreview', () => {
  const ready = (truncated: boolean): Preview => ({ pages: [], truncated, draw: vi.fn() })
  const file = new File(['%PDF-'], 'a.pdf')
  const settle = () => new Promise((resolve) => setTimeout(resolve))
  const html = (target = file) => renderToStaticMarkup(hooks.draw(() => PdfPreview({ file: target })))

  beforeEach(() => {
    vi.mocked(openPdfPreview).mockReset()
  })

  it.each([
    ['PasswordException', '암호가 걸린 PDF라 미리 볼 수 없습니다'],
    ['InvalidPDFException', '이력서를 미리 볼 수 없습니다'],
  ])('%s이면 "%s"', async (name, text) => {
    vi.mocked(openPdfPreview).mockRejectedValue(Object.assign(new Error('x'), { name }))

    expect(html()).toContain('이력서를 불러오는 중...')
    await settle()

    expect(html()).toContain(text)
  })

  it.each([true, false])('앞부분만 보여주는지(%s)에 따라 30쪽 안내를 보여준다', async (truncated) => {
    vi.mocked(openPdfPreview).mockResolvedValue(ready(truncated))

    html()
    await settle()

    expect(html().includes('30쪽까지만 보여줍니다. 전체는 크게 보기에서 볼 수 있어요')).toBe(truncated)
  })

  it('파일을 바꾸거나 창을 닫으면 앞의 것을 그만두고, 늦게 온 앞 파일의 결과는 버린다', async () => {
    let finish!: (preview: Preview) => void
    vi.mocked(openPdfPreview)
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
      .mockReturnValueOnce(new Promise(() => {}))
    const second = new File(['%PDF-'], 'b.pdf')

    html()
    html(second)
    const signals = vi.mocked(openPdfPreview).mock.calls.map(([, signal]) => signal)
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
    finish(ready(true))
    await settle()
    expect(html(second)).toContain('이력서를 불러오는 중...')
    hooks.unmount()

    expect(signals[1].aborted).toBe(true)
  })
})

describe('usePdfPage', () => {
  it('가까워진 쪽을 그리고, 사라지면 그리기를 멈추고 canvas를 비운다', () => {
    let see!: (entries: { isIntersecting: boolean }[]) => void
    vi.stubGlobal('window', { devicePixelRatio: 1 })
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof see) {
        see = callback
      }
      observe() {}
      disconnect() {}
    })
    const cancel = vi.fn()
    const draw = vi.fn(() => ({ done: Promise.resolve(), cancel }))
    const canvas = { width: 600, height: 800 } as HTMLCanvasElement
    const options = { preview: { pages: [], truncated: false, draw }, number: 1, width: 300, box: {} as HTMLElement, onFail: () => {} }
    const render = () => hooks.draw(() => usePdfPage(options))

    render()(canvas)
    render()
    expect(draw).not.toHaveBeenCalled()
    see([{ isIntersecting: true }])
    render()
    expect(draw).toHaveBeenCalledExactlyOnceWith(1, canvas, 300, 1)
    hooks.unmount()

    expect(cancel).toHaveBeenCalled()
    expect(canvas).toMatchObject({ width: 0, height: 0 })
  })
})
