import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import GeminiTestPage from '../../../../src/pages/admin/gemini-test/GeminiTestPage.tsx'
import { useGeminiTest, type GeminiTestState } from '../../../../src/pages/admin/gemini-test/hooks/useGeminiTest.ts'

vi.mock('../../../../src/pages/admin/gemini-test/hooks/useGeminiTest.ts')

const page = (state: GeminiTestState) => {
  vi.mocked(useGeminiTest).mockReturnValue({ state, read: vi.fn() })
  return renderToStaticMarkup(<GeminiTestPage />)
}

const measure = { size: 2048, base64Length: 2732, convertMs: 12.4, requestMs: 3456.7 }

describe('Gemini 읽기 실험 화면', () => {
  it('고르기 전에 안내를 보여준다', () => {
    const html = page({ status: 'idle' })

    expect(html).toContain('시험 중입니다. 실제 지원자의 파일을 고르지 마세요')
    expect(html).toContain('고른 PDF는 Google Gemini로 보내 읽고, 이 앱에는 저장하지 않습니다')
    expect(page({ status: 'reading' })).toContain('Gemini가 읽는 중...')
  })

  it('크기, 시간, 네 값을 보여주고 없는 값은 없음, 경력 요약은 줄바꿈을 유지한다', () => {
    const result = {
      name: '지원자A',
      email: null,
      career_summary: 'A사\nB사',
      desired_salary: '4500',
      invalid_fields: ['email'],
    }

    const html = page({ status: 'done', result, ...measure })

    expect(html).toContain('파일 크기 2,048바이트')
    expect(html).toContain('2,732')
    expect(html).toContain('12ms')
    expect(html).toContain('3,457ms')
    expect(html).toContain('지원자A')
    expect(html).toMatch(/이메일<\/dt><dd[^>]*>없음</)
    expect(html).toMatch(/<dd class="whitespace-pre-wrap">A사\nB사</)
    expect(html).toContain('4500')
  })

  it('실패하면 status와 message를 보여준다', () => {
    const html = page({ status: 'failed', httpStatus: 400, message: '한도 초과 (429)', ...measure })

    expect(html).toMatch(/role="alert"[^>]*>실패 \(status 400\): 한도 초과 \(429\)/)
  })
})
