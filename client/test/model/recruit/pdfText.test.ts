import { describe, expect, it, vi } from 'vitest'
import {
  MAX_PDF_PAGES,
  MAX_PDF_SIZE,
  readPdfText,
  type PdfDocument,
  type PdfPiece,
} from '../../../src/model/recruit/pdfText.ts'

function pdfFile(name = 'resume.pdf', content = '%PDF-1.7\n') {
  return new File([content], name)
}

function piece(text: string, x = 0, y = 700): PdfPiece {
  return { text, x, y, width: text.length * 10, height: 10 }
}

const longText = '지어낸 이력서의 글자입니다. '.repeat(3)

function fakeDocument(pages: PdfPiece[][], overrides: Partial<PdfDocument> = {}): PdfDocument {
  return {
    mode: 'worker',
    pageCount: pages.length,
    readPage: vi.fn(async (page: number) => pages[page - 1]),
    close: vi.fn(async () => {}),
    ...overrides,
  }
}

function failure(kind: string, errorName: string | null = null) {
  return expect.objectContaining({ kind, errorName })
}

describe('readPdfText', () => {
  it('확장자가 pdf가 아니면 열지 않는다', async () => {
    const open = vi.fn()

    await expect(readPdfText(pdfFile('resume.docx'), { open })).rejects.toEqual(failure('NOT_PDF'))
    expect(open).not.toHaveBeenCalled()
  })

  it('파일 앞부분에 PDF 표시가 없으면 열지 않는다', async () => {
    const open = vi.fn()

    await expect(readPdfText(pdfFile('a.PDF', 'plain text'), { open })).rejects.toEqual(failure('NOT_PDF'))
    expect(open).not.toHaveBeenCalled()
  })

  it('20MB를 넘으면 내용을 읽기 전에 거부한다', async () => {
    const file = pdfFile()
    Object.defineProperty(file, 'size', { value: MAX_PDF_SIZE + 1 })
    const read = vi.spyOn(file, 'arrayBuffer')

    await expect(readPdfText(file, { open: vi.fn() })).rejects.toEqual(failure('TOO_LARGE'))
    expect(read).not.toHaveBeenCalled()
  })

  it('20MB는 읽는다', async () => {
    const file = pdfFile()
    Object.defineProperty(file, 'size', { value: MAX_PDF_SIZE })
    const open = async () => fakeDocument([[piece(longText)]])

    await expect(readPdfText(file, { open })).resolves.toMatchObject({ pageCount: 1 })
  })

  it('조각을 위에서 아래, 왼쪽에서 오른쪽으로 줄로 묶고 닫는다', async () => {
    const pdf = fakeDocument([
      [piece('아래 줄은 지어낸 이력서의 긴 문장이고 서른 글자를 넘기려고 더 적었습니다', 0, 600), piece('홍길동', 100), piece('성명', 0, 702), piece('A\u0001B', 200)],
    ])

    const result = await readPdfText(pdfFile(), { open: async () => pdf })

    expect(result.lines).toEqual(['성명 홍길동 A B', '아래 줄은 지어낸 이력서의 긴 문장이고 서른 글자를 넘기려고 더 적었습니다'])
    expect(result).toMatchObject({ mode: 'worker', truncated: false })
    expect(pdf.close).toHaveBeenCalledOnce()
  })

  it('30쪽까지만 읽는다', async () => {
    const pdf = fakeDocument(Array.from({ length: 31 }, () => [piece(longText)]))

    const result = await readPdfText(pdfFile(), { open: async () => pdf })

    expect(pdf.readPage).toHaveBeenCalledTimes(MAX_PDF_PAGES)
    expect(result).toMatchObject({ pageCount: 31, truncated: true })
  })

  it('공백을 뺀 글자가 30자 미만이면 NO_TEXT', async () => {
    const pdf = fakeDocument([[piece('가'.repeat(29))]])

    await expect(readPdfText(pdfFile(), { open: async () => pdf })).rejects.toEqual(failure('NO_TEXT'))
    expect(pdf.close).toHaveBeenCalledOnce()
  })

  it.each([
    ['PasswordException', 'PASSWORD'],
    ['InvalidPDFException', 'FAILED'],
  ])('%s는 %s이고 에러 메시지는 남기지 않는다', async (name, kind) => {
    const open = async () => {
      throw Object.assign(new Error('파일 내용이 섞인 메시지'), { name })
    }

    await expect(readPdfText(pdfFile(), { open })).rejects.toEqual(failure(kind, name))
    await expect(readPdfText(pdfFile(), { open })).rejects.toHaveProperty('message', kind)
  })
})
