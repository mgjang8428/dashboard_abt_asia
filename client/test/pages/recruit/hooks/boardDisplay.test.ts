import { describe, expect, it } from 'vitest'
import type { Applicant, PostingListItem } from '../../../../src/model/recruit/postingApi.ts'
import { STAGE_OPTIONS, toCardColumns, toDetail, toPostingRow } from '../../../../src/pages/recruit/hooks/boardDisplay.ts'

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'INTERVIEW_DONE',
  interview_round: 2,
  applied_on: '2026-12-01',
  career_summary: '경력',
  portfolio_link: null,
  resume_link: 'https://example.com/resume',
  days_in_stage: 8,
  is_overdue: true,
}

const posting: PostingListItem = {
  posting_id: 'A',
  title: '공고 A',
  status: '진행',
  link: null,
  job: '',
  can_view_applicants: true,
  stage_counts: { DOCUMENT: 2, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 1, ONBOARDING: 1 },
  overdue_count: 2,
}

const labels = (value: Applicant) => toDetail(value).items.map(({ label }) => label)

describe('boardDisplay', () => {
  it('공고 줄의 인원 수, 오래 멈춤, 상태 구분을 만든다', () => {
    const row = toPostingRow(posting)

    expect(row.counts.map(({ label, count }) => `${label} ${count}`).join(' · ')).toBe(
      '서류 2 · 면접요청 0 · 면접완료 1 · 입사 1',
    )
    expect(row).toMatchObject({ statusKind: 'open', overdue: '오래 멈춤 2' })
    expect(toPostingRow({ ...posting, stage_counts: undefined, overdue_count: 0 })).toMatchObject({
      counts: [],
      overdue: null,
    })
  })

  it.each([
    [' 마감 ', 'closed'],
    ['진행'.normalize('NFD'), 'open'],
    ['작성중', 'other'],
  ])('상태 "%s"의 구분은 %s', (status, kind) => {
    expect(toPostingRow({ ...posting, status }).statusKind).toBe(kind)
  })

  it('칸의 카드에 차수, 며칠째, 주황 여부를 담는다', () => {
    const columns = toCardColumns([applicant])

    expect(columns).toHaveLength(5)
    expect(columns[3].cards).toEqual([
      {
        applicant_id: 1,
        stage: 'INTERVIEW_DONE',
        saving: false,
        name: '지원자A',
        round: '2차',
        daysText: '8일째',
        overdue: true,
      },
    ])
  })

  it('면접요청과 면접완료 카드에만 1차부터 차수를 담는다', () => {
    const stages = ['REJECTED', 'DOCUMENT', 'INTERVIEW_REQUEST', 'INTERVIEW_DONE', 'ONBOARDING'] as const
    const columns = toCardColumns(
      stages.map((stage, index) => ({ ...applicant, applicant_id: index + 1, stage, interview_round: 1 })),
    )

    expect(columns.map(({ cards }) => cards[0].round)).toEqual([null, null, '1차', '1차', null])
  })

  it('저장 중인 카드와 상세에는 차수를 보여주지 않는다', () => {
    expect(toCardColumns([applicant], { 1: 'INTERVIEW_DONE' })[3].cards[0]).toMatchObject({
      saving: true,
      round: null,
    })
    expect(toDetail(applicant, { moving: true })).toMatchObject({ saving: true, stageText: '면접 완료' })
  })

  it('메모는 항목이 아니라 따로 만들고, 초안이 있으면 입력 상태다', () => {
    expect(toDetail(applicant).memo).toBeNull()
    expect(toDetail({ ...applicant, memo: '메모' }).memo).toMatchObject({
      value: '메모',
      editing: false,
      unchanged: true,
      updatedText: null,
    })
    expect(toDetail({ ...applicant, memo: '메모' }, { memoDraft: ' 메모 ' }).memo).toMatchObject({ unchanged: true })
    expect(toDetail({ ...applicant, memo: '메모' }, { memoDraft: '' }).memo).toMatchObject({
      value: '',
      editing: true,
      unchanged: false,
    })
  })

  it.each([
    ['2026-12-24T10:00:00+09:00', '12/24 수정'],
    ['2026-12-31T15:00:00Z', '1/1 수정'],
    ['', null],
    ['어제', null],
    ['1', null],
    ['2026-13-40', null],
  ])('메모를 고친 시각 "%s"는 %s로 보여준다', (memo_updated_at, expected) => {
    expect(toDetail({ ...applicant, memo: '메모', memo_updated_at }).memo!.updatedText).toBe(expected)
  })

  it('정보나 메모를 저장 중인 카드는 막되 차수는 그대로 보여준다', () => {
    expect(toCardColumns([applicant], {}, [1])[3].cards[0]).toMatchObject({ saving: true, round: '2차' })
  })

  it('단계를 고르는 항목은 불합격까지 5개다', () => {
    expect(STAGE_OPTIONS.map(({ label }) => label)).toEqual([
      '불합격',
      '서류 접수',
      '면접 요청',
      '면접 완료',
      '입사 프로세스',
    ])
  })

  it('상세 패널의 단계에는 차수를 붙인다', () => {
    expect(toDetail(applicant).stageText).toBe('면접 완료 · 2차')
    expect(toDetail({ ...applicant, stage: 'ONBOARDING' }).stageText).toBe('입사 프로세스')
  })

  it('응답에 없는 값은 항목을 만들지 않는다', () => {
    const { days_in_stage: _days, is_overdue: _overdue, resume_link: _resume, ...hidden } = applicant

    expect(labels(hidden)).toEqual(['경력', '지원일', '서류'])
    expect(toDetail(hidden).days).toBeNull()
    const admin = { ...applicant, skills: [], email: '', desired_salary: '', memo: '' }
    expect(labels(admin)).toEqual(['스킬', '경력', '지원일', '이메일', '희망 연봉', '서류'])
  })

  it('직무가 있으면 경력 앞에 첫 항목으로 만든다', () => {
    const { items } = toDetail(applicant, { job: '직무A' })

    expect(items.slice(0, 2).map(({ label }) => label)).toEqual(['직무', '경력'])
    expect(items[0]).toEqual({ label: '직무', icon: 'job', value: '직무A' })
  })

  it('직무가 비어 있으면 직무 항목을 만들지 않는다', () => {
    expect(toDetail(applicant, { job: '' }).items.map(({ label }) => label)).toEqual(['경력', '지원일', '서류'])
  })

  it.each([
    ['2026-12-01', '2026.12.01'],
    ['12월 1일', '12월 1일'],
    ['', ''],
  ])('지원일 "%s"는 "%s"로 보여준다', (applied_on, text) => {
    expect(toDetail({ ...applicant, applied_on }).items.find(({ label }) => label === '지원일')?.value).toBe(text)
  })

  it('며칠째, 연봉, 서류를 보여줄 값으로 만든다', () => {
    const { days, items } = toDetail({ ...applicant, desired_salary: '4500' })
    const item = (label: string) => items.find((other) => other.label === label)

    expect(days).toEqual({ text: '8일째', overdue: true })
    expect(item('희망 연봉')?.value).toBe('4,500만원')
    expect(item('서류')?.links).toEqual([{ label: '이력서', icon: 'pdf', url: 'https://example.com/resume' }])
    expect(toDetail({ ...applicant, resume_link: null }).items.at(-1)?.links).toEqual([])
  })
})
