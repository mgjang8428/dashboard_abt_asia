import { useEffect, useRef, type ReactNode } from 'react'
import { formatCareer, formatSalary, type Applicant } from '../../../../../prototype/mockApplicants.ts'
import TagBadge from './TagBadge.tsx'

interface ApplicantDetailDialogProps {
  applicant: Applicant
  /** 지원한 공고명 */
  postingTitle: string
  /** 희망 연봉을 보여줄지 (salaryRoles) */
  canViewSalary: boolean
  /** 이력서 PDF 버튼을 보여줄지 (resumeRoles) */
  canViewResume: boolean
  onOpenResume: () => void
  onClose: () => void
}

/** 빈 값은 '-'로 보여준다. */
const orDash = (value: string) => value || '-'

/**
 * 지원자 상세 정보 창. 브라우저 기본 dialog를 모달로 띄운다.
 * 희망 연봉과 이력서는 권한이 있을 때만 보여준다. 수정은 등록/수정 창에서 한다.
 */
function ApplicantDetailDialog({
  applicant,
  postingTitle,
  canViewSalary,
  canViewResume,
  onOpenResume,
  onClose,
}: ApplicantDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    // ESC로 닫아도 onClose가 불린다.
    <dialog id="recruit-applicant-detail" ref={dialogRef} onClose={onClose} className="w-full max-w-lg">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <h4>{applicant.name}</h4>
          <TagBadge tag={applicant.tag} />
        </div>

        <DetailSection id="recruit-applicant-detail-basic" title="기본 정보">
          <DetailRow label="이메일">{applicant.email}</DetailRow>
          <DetailRow label="연락처">{orDash(applicant.phone)}</DetailRow>
          <DetailRow label="최종 학력">{orDash(applicant.education)}</DetailRow>
        </DetailSection>

        <DetailSection id="recruit-applicant-detail-career" title="경력">
          <DetailRow label="총 경력">{formatCareer(applicant.careerYears)}</DetailRow>
          <DetailRow label="최근 직장">{orDash(applicant.recentCompany)}</DetailRow>
        </DetailSection>

        <DetailSection id="recruit-applicant-detail-application" title="지원 정보">
          <DetailRow label="지원 공고">{postingTitle}</DetailRow>
          <DetailRow label="지원일">{applicant.appliedDate}</DetailRow>
          <DetailRow label="입사 가능 시기">{orDash(applicant.availableDate)}</DetailRow>
          {canViewSalary && <DetailRow label="희망 연봉">{formatSalary(applicant.desiredSalary)}</DetailRow>}
          {canViewResume && (
            <DetailRow label="이력서">
              {applicant.resumeUrl ? (
                <button
                  type="button"
                  onClick={onOpenResume}
                  className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                >
                  PDF
                </button>
              ) : (
                '-'
              )}
            </DetailRow>
          )}
        </DetailSection>

        <DetailSection id="recruit-applicant-detail-memo" title="메모">
          <p className="text-sm whitespace-pre-wrap text-gray-800">{orDash(applicant.memo)}</p>
        </DetailSection>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            닫기
          </button>
        </div>
      </div>
    </dialog>
  )
}

/** 상세 정보의 묶음 하나. 소제목 아래에 항목을 나열한다. */
function DetailSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-2">
      <h5 className="border-b border-gray-200 pb-1 text-sm">{title}</h5>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  )
}

/** 상세 정보의 항목 한 줄: 왼쪽 이름, 오른쪽 값. */
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[7rem_1fr] items-center text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </dl>
  )
}

export default ApplicantDetailDialog
