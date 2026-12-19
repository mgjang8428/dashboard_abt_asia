import { useEffect, useState } from 'react'
import { jobPostings } from '../../../../prototype/mockRecruit.ts'
import { formatDate, type Applicant } from '../../../../prototype/mockApplicants.ts'
import { useRecruitStore } from '../../../../stores/recruitStore.ts'
import { useMenuStore } from '../../../../stores/menuStore.ts'
import { useUserStore } from '../../../../stores/userStore.ts'
import ApplicantFormDialog from './components/ApplicantFormDialog.tsx'
import TagBadge from './components/TagBadge.tsx'
import { goBack, subscribeHistory } from '../../../../utils/history.ts'

/** 열려 있는 등록/수정 창. null이면 닫힘. */
type FormState = { mode: '등록' | '수정'; initial: Applicant } | null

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
  const [form, setForm] = useState<FormState>(null)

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
        stage: '서류 검토',
        tag: '신규',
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

          <section id="recruit-applicants" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h5>
                지원자 <span className="ml-1 text-sm font-normal text-gray-500">{applicants.length}명</span>
              </h5>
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
                    <th className="w-32">전형 단계</th>
                    <th>태그</th>
                    {isAdmin && <th className="w-24" />}
                  </tr>
                </thead>
                <tbody>
                  {applicants.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="py-6 text-center text-gray-500">
                        지원자가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    applicants.map((applicant) => (
                      <tr key={applicant.id} id={`recruit-applicants-row-${applicant.id}`}>
                        <td className="font-medium text-gray-900">{applicant.name}</td>
                        <td className="truncate">{applicant.email}</td>
                        <td>{applicant.appliedDate}</td>
                        <td>{applicant.stage}</td>
                        <td>
                          <TagBadge tag={applicant.tag} />
                        </td>
                        {isAdmin && (
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={() => setForm({ mode: '수정', initial: applicant })}
                              className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                            >
                              수정
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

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
