import { useEffect, useState } from 'react'
import { jobPostings } from '../../../../prototype/mockRecruit.ts'
import { applicantTags, formatDate, type Applicant, type ApplicantTag } from '../../../../prototype/mockApplicants.ts'
import { useRecruitStore } from '../../../../stores/recruitStore.ts'
import { useMenuStore } from '../../../../stores/menuStore.ts'
import { resumeRoles, salaryRoles, useUserStore } from '../../../../stores/userStore.ts'
import ApplicantFormDialog from './components/ApplicantFormDialog.tsx'
import ApplicantMemoDialog from './components/ApplicantMemoDialog.tsx'
import ApplicantDetailDialog from './components/ApplicantDetailDialog.tsx'
import TagBadge from './components/TagBadge.tsx'
import StatCard from '../dashboard/components/StatCard.tsx'
import { goBack, subscribeHistory } from '../../../../utils/history.ts'

/** 태그별 지원자 수 카드의 HTML id 끝부분. */
const tagIds: Record<ApplicantTag, string> = {
  '검토 전': 'unreviewed',
  서류합격: 'document-passed',
  실무면접: 'interview',
  보류: 'hold',
  불합격: 'rejected',
}

/** 지원자 표의 분류 탭. 진행 중은 아직 전형이 끝나지 않은 지원자(검토 전·서류합격·실무면접). */
const filters = ['전체', '진행 중', '보류', '불합격'] as const
type ApplicantFilter = (typeof filters)[number]
const filterTags: Record<ApplicantFilter, readonly ApplicantTag[]> = {
  전체: applicantTags,
  '진행 중': ['검토 전', '서류합격', '실무면접'],
  보류: ['보류'],
  불합격: ['불합격'],
}
/** 탭의 HTML id 끝부분. */
const filterIds: Record<ApplicantFilter, string> = {
  전체: 'all',
  '진행 중': 'in-progress',
  보류: 'hold',
  불합격: 'rejected',
}

/** 열려 있는 등록/수정 창. null이면 닫힘. */
type FormState = { mode: '등록' | '수정'; initial: Applicant } | null

/** 이력서 PDF 열기. 아직 구현하지 않아 알림만 띄운다. */
const openResume = () => window.alert('이력서 PDF 보기는 아직 구현되지 않았습니다.')

/**
 * 채용 > 공고 목록 > 지원자 목록. 공고 목록에서 '지원자 목록'을 눌러 들어오면 그 공고의 지원자를 보여준다.
 * 관리자 권한이면 지원자를 등록하고 수정할 수 있다.
 */
function Applicants() {
  const selectedPostingId = useRecruitStore((state) => state.selectedPostingId)
  const allApplicants = useRecruitStore((state) => state.applicants)
  const addApplicant = useRecruitStore((state) => state.addApplicant)
  const updateApplicant = useRecruitStore((state) => state.updateApplicant)
  const select = useMenuStore((state) => state.select)
  const isAdmin = useUserStore((state) => state.role === '관리자')
  /** 이력서 열을 보여줄지. 관리자·대표만 이력서를 볼 수 있다. */
  const canViewResume = resumeRoles.includes(useUserStore((state) => state.role))
  /** 상세 정보 창에서 희망 연봉을 보여줄지. 관리자·대표·C레벨만 연봉을 볼 수 있다. */
  const canViewSalary = salaryRoles.includes(useUserStore((state) => state.role))
  const [form, setForm] = useState<FormState>(null)
  /** 메모를 보고 있는 지원자. null이면 메모 창 닫힘. */
  const [memoApplicant, setMemoApplicant] = useState<Applicant | null>(null)
  /** 상세 정보를 보고 있는 지원자. null이면 상세 창 닫힘. */
  const [detailApplicant, setDetailApplicant] = useState<Applicant | null>(null)

  // 브라우저 뒤로가기를 누르면 공고 목록으로 돌아간다.
  useEffect(
    () =>
      subscribeHistory((state) => {
        if (state?.view !== 'applicants') select('채용', '공고 목록')
      }),
    [select],
  )

  const posting = jobPostings.find((p) => p.id === selectedPostingId)
  const applicants = allApplicants.filter((a) => a.postingId === selectedPostingId)
  /** 지원자 표에서 고른 분류 탭. 처음은 전체. */
  const [filter, setFilter] = useState<ApplicantFilter>('전체')
  const countOf = (f: ApplicantFilter) => applicants.filter((a) => filterTags[f].includes(a.tag)).length
  const shownApplicants = applicants.filter((a) => filterTags[filter].includes(a.tag))

  const openCreate = () => {
    if (!posting) return
    setForm({
      mode: '등록',
      initial: {
        id: `${posting.id}-${Date.now()}`,
        postingId: posting.id,
        name: '',
        email: '',
        appliedDate: formatDate(new Date()),
        tag: '검토 전',
        memo: '',
        resumeUrl: '',
        desiredSalary: null,
        phone: '',
        education: '',
        careerYears: null,
        recentCompany: '',
        availableDate: '',
      },
    })
  }

  const save = (applicant: Applicant) => {
    if (form?.mode === '등록') addApplicant(applicant)
    else updateApplicant(applicant)
    setForm(null)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 뒤로가기: 브라우저 뒤로가기와 같게 동작해 공고 목록으로 돌아간다. 제목과 분리해 그 위에 따로 둔다. */}
      <button
        id="recruit-applicants-back"
        type="button"
        onClick={goBack}
        aria-label="공고 목록으로 돌아가기"
        className="flex items-center gap-1 self-start border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        뒤로
      </button>

      <h3 id="recruit-applicants-title">채용 &gt; 공고 목록 &gt; 지원자 목록</h3>

      {!posting ? (
        <p className="text-sm text-gray-500">공고 목록에서 공고의 '지원자 목록'을 눌러 주세요.</p>
      ) : (
        <>
          <div id="recruit-applicants-posting" className="rounded-xs border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">선택한 공고</p>
            <p className="mt-1 text-lg font-semibold text-gray-900">{posting.title}</p>
            <small className="mt-1 block">
              {posting.department} · {posting.job} · {posting.career} · {posting.startDate} ~ {posting.endDate} ({posting.status})
            </small>
          </div>

          {/* 선택한 공고의 지원자 수: 전체와 태그별 인원. */}
          <div id="recruit-applicants-summary" className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <StatCard id="recruit-applicants-summary-total" label="전체 지원자" value={String(applicants.length)} unit="명" />
            {applicantTags.map((tag) => (
              <StatCard
                key={tag}
                id={`recruit-applicants-summary-${tagIds[tag]}`}
                label={tag}
                value={String(applicants.filter((a) => a.tag === tag).length)}
                unit="명"
              />
            ))}
          </div>

          <section id="recruit-applicants" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              {/* 분류 탭: 고른 분류의 지원자만 표에 보여준다. */}
              <div id="recruit-applicants-tabs" className="flex gap-2">
                {filters.map((f) => (
                  <button
                    key={f}
                    id={`recruit-applicants-tab-${filterIds[f]}`}
                    type="button"
                    onClick={() => setFilter(f)}
                    aria-pressed={filter === f}
                    className={`rounded-full border px-4 py-1.5 ${
                      filter === f ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {f} {countOf(f)}
                  </button>
                ))}
              </div>
              {isAdmin && (
                <button id="recruit-applicants-create" type="button" onClick={openCreate}>
                  지원자 등록
                </button>
              )}
            </div>

            <div className="rounded-xs border border-gray-200 bg-white">
              <table id="recruit-applicants-table" className="table-fixed">
                <thead>
                  <tr>
                    <th className="w-32">이름</th>
                    <th className="w-64">이메일</th>
                    <th className="w-32">지원일</th>
                    <th className="w-40">태그</th>
                    {canViewResume && <th className="w-24 text-center">이력서</th>}
                    <th className="w-24 text-center">메모</th>
                    {/* 마지막 열은 너비를 두지 않아 남는 공간을 차지한다. 상세 정보 버튼(관리자면 수정 버튼도)이 왼쪽에 붙는다. */}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shownApplicants.length === 0 ? (
                    <tr>
                      <td colSpan={canViewResume ? 7 : 6} className="py-6 text-center text-gray-500">
                        {filter === '전체' ? '지원자가 없습니다.' : `${filter} 지원자가 없습니다.`}
                      </td>
                    </tr>
                  ) : (
                    shownApplicants.map((applicant) => (
                      <tr key={applicant.id} id={`recruit-applicants-row-${applicant.id}`}>
                        <td className="font-medium text-gray-900">{applicant.name}</td>
                        <td className="truncate">{applicant.email}</td>
                        <td>{applicant.appliedDate}</td>
                        <td>
                          <TagBadge tag={applicant.tag} />
                        </td>
                        {/* 이력서 링크가 있으면 PDF 버튼, 없으면 '없음'. */}
                        {canViewResume && (
                          <td className="text-center">
                            {applicant.resumeUrl ? (
                              <button
                                type="button"
                                onClick={openResume}
                                className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                              >
                                PDF
                              </button>
                            ) : (
                              <span className="text-xs text-gray-400">없음</span>
                            )}
                          </td>
                        )}
                        {/* 메모가 있으면 버튼, 없으면 '없음'. */}
                        <td className="text-center">
                          {applicant.memo ? (
                            <button
                              type="button"
                              onClick={() => setMemoApplicant(applicant)}
                              className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                            >
                              메모
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">없음</span>
                          )}
                        </td>
                        <td>
                          <span className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailApplicant(applicant)}
                              className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                            >
                              상세 정보
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setForm({ mode: '수정', initial: applicant })}
                                className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                              >
                                수정
                              </button>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {detailApplicant && posting && (
        <ApplicantDetailDialog
          applicant={detailApplicant}
          postingTitle={posting.title}
          canViewSalary={canViewSalary}
          canViewResume={canViewResume}
          onOpenResume={openResume}
          onClose={() => setDetailApplicant(null)}
        />
      )}

      {memoApplicant && <ApplicantMemoDialog applicant={memoApplicant} onClose={() => setMemoApplicant(null)} />}

      {form && (
        <ApplicantFormDialog
          key={form.initial.id}
          mode={form.mode}
          initial={form.initial}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}

export default Applicants
