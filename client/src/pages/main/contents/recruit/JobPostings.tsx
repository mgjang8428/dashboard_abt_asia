import { useState } from 'react'
import { CLOSING_SOON_DAYS, jobPostings, type JobPostingStatus } from '../../../../prototype/mockRecruit.ts'
import { useMenuStore } from '../../../../stores/menuStore.ts'
import { useRecruitStore } from '../../../../stores/recruitStore.ts'
import { applicantRoles, useUserStore } from '../../../../stores/userStore.ts'
import { pushHistory } from '../../../../utils/history.ts'
import { applicantTags } from '../../../../prototype/mockApplicants.ts'
import ApplicantCounts from './components/ApplicantCounts.tsx'
import TagBadge from './components/TagBadge.tsx'
import PostingHtmlEditor from './components/PostingHtmlEditor.tsx'

const tabs: JobPostingStatus[] = ['진행중', '마감']

/**
 * 상태별 색. 진행중은 초록, 마감은 회색으로 탭과 표에 같이 써서 어느 쪽을 보고 있는지 구분되게 한다.
 * tab: 선택된 탭, dot: 탭 안의 점, table: 표 윗선, text: 표 글자색
 */
const statusStyles: Record<JobPostingStatus, { tab: string; dot: string; table: string; text: string }> = {
  진행중: { tab: 'border-emerald-600 bg-emerald-600 text-white', dot: 'bg-emerald-500', table: 'border-t-emerald-600', text: '' },
  마감: { tab: 'border-gray-500 bg-gray-500 text-white', dot: 'bg-gray-400', table: 'border-t-gray-400', text: 'text-gray-400' },
}

/**
 * 채용 > 공고 목록. 위쪽에 마감 임박 공고를 보여주고,
 * 아래 표는 진행중/마감 탭으로 나눠 보여준다. 지금은 시연용 데이터.
 */
function JobPostings() {
  const [tab, setTab] = useState<JobPostingStatus>('진행중')
  const select = useMenuStore((state) => state.select)
  const setSelectedPostingId = useRecruitStore((state) => state.setSelectedPostingId)
  const postingHtml = useRecruitStore((state) => state.postingHtml)
  const updatePostingHtml = useRecruitStore((state) => state.updatePostingHtml)
  const role = useUserStore((state) => state.role)
  const isAdmin = role === '관리자'
  /** 지원자 목록 버튼과 지원자 수 열을 보여줄지. 일반 권한은 지원자를 볼 수 없어 숨긴다. */
  const canViewApplicants = applicantRoles.includes(role)
  /** 표 맨 오른쪽 버튼 열을 둘지. 보여줄 버튼이 하나도 없으면(일반 권한) 열을 없앤다. */
  const hasActions = isAdmin || canViewApplicants
  /** 원본 편집 중인 공고 id. 없으면 null. */
  const [editingId, setEditingId] = useState<string | null>(null)
  const editingPosting = jobPostings.find((posting) => posting.id === editingId)

  /** 공고의 지원자 목록 화면으로 이동한다. 브라우저 뒤로가기로 공고 목록에 돌아올 수 있게 기록을 남긴다. */
  const goToApplicants = (postingId: string) => {
    setSelectedPostingId(postingId)
    select('채용', '지원자 목록')
    pushHistory({ view: 'applicants' })
  }
  const postings = jobPostings.filter((posting) => posting.status === tab)
  /** 진행중 공고 중 마감까지 CLOSING_SOON_DAYS일 이하로 남은 공고. 마감이 가까운 순. */
  const closingSoon = jobPostings
    .filter((posting) => posting.status === '진행중' && posting.daysLeft <= CLOSING_SOON_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft)

  return (
    <div className="flex flex-col gap-6">
      <h3 id="recruit-postings-title">채용 &gt; 공고 목록</h3>

      <section id="recruit-closing-soon" className="flex flex-col gap-3">
        <h5>
          마감 임박 공고 <span className="ml-1 text-sm font-normal text-gray-500">마감 {CLOSING_SOON_DAYS}일 이내</span>
        </h5>
        {closingSoon.length === 0 ? (
          <p className="text-sm text-gray-500">마감이 임박한 공고가 없습니다.</p>
        ) : (
          <ul className="divide-y divide-gray-200 rounded-xs border border-gray-200 bg-white">
            {closingSoon.map((posting) => (
              // 열마다 너비를 정해 모든 열을 왼쪽부터 차례로 붙인다.
              <li key={posting.id} id={`recruit-closing-soon-row-${posting.id}`} className="grid grid-cols-[3.5rem_minmax(0,22rem)_12rem_1fr_auto] items-center gap-4 px-4 py-3">
                <span className="font-semibold text-[#9E1F24]">{formatDday(posting.daysLeft)}</span>
                <span className="truncate font-medium text-gray-900" title={posting.title}>
                  {posting.title}
                </span>
                <span className="text-sm text-gray-500">
                  {posting.department} · {posting.job}
                </span>
                <span className="text-sm text-gray-500">~{posting.endDate}</span>
                {canViewApplicants && <ApplicantsButton onClick={() => goToApplicants(posting.id)} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="recruit-postings" className="flex flex-col gap-3">
        <h5>전체 공고</h5>
        <div id="recruit-postings-tabs" className="flex gap-2">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 ${
                tab === t ? statusStyles[t].tab : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              {/* 상태 점. 선택된 탭에서는 바탕색 위에서 보이도록 흰색으로 바뀐다. */}
              <span className={`size-2 rounded-full ${tab === t ? 'bg-white' : statusStyles[t].dot}`} />
              {t} {jobPostings.filter((posting) => posting.status === t).length}
            </button>
          ))}
        </div>

        <div className={`rounded-xs border border-t-4 border-gray-200 bg-white ${statusStyles[tab].table} ${statusStyles[tab].text}`}>
          {/* table-fixed: 열 너비를 고정해 열들이 왼쪽부터 붙고, 남는 공간은 마지막 기간 열이 차지한다.
              열 너비는 colgroup에서 정한다. */}
          <table id="recruit-postings-table" className="table-fixed">
            <colgroup>
              <col className="w-80" />
              {/* 지원자 수 열: 지원자를 볼 수 없는 권한(일반)에게는 숨긴다. */}
              {canViewApplicants && (
                <>
                  <col className="w-20" />
                  {applicantTags.map((tag) => (
                    <col key={tag} className="w-24" />
                  ))}
                </>
              )}
              <col />
              {hasActions && <col className={isAdmin ? 'w-52' : 'w-32'} />}
            </colgroup>
            <thead>
              <tr>
                <th>공고명</th>
                {canViewApplicants && (
                  <>
                    <th className="text-center">전체</th>
                    {applicantTags.map((tag) => (
                      <th key={tag} className="text-center font-normal">
                        <TagBadge tag={tag} />
                      </th>
                    ))}
                  </>
                )}
                <th>기간</th>
                {hasActions && <th />}
              </tr>
            </thead>
            <tbody>
              {postings.map((posting) => {
                return (
                  <tr key={posting.id} id={`recruit-postings-row-${posting.id}`}>
                    {/* 공고명 아래에 부서 • 경력 • 직무를 작게 붙인다. */}
                    <td>
                      <p className={`font-medium ${tab === '마감' ? 'text-gray-400' : 'text-gray-900'}`}>{posting.title}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {posting.department} • {posting.career} • {posting.job}
                      </p>
                    </td>
                    {canViewApplicants && <ApplicantCounts postingId={posting.id} />}
                    <td className="whitespace-nowrap">
                      {posting.startDate} ~ {posting.endDate}
                      {posting.status === '진행중' && (
                        <span className="ml-2 text-xs text-gray-500">{formatDday(posting.daysLeft)}</span>
                      )}
                    </td>
                    {hasActions && (
                      <td className="text-right">
                        <span className="inline-flex gap-2">
                          {isAdmin && (
                            <SmallButton onClick={() => setEditingId(posting.id)}>원본 편집</SmallButton>
                          )}
                          {canViewApplicants && <ApplicantsButton onClick={() => goToApplicants(posting.id)} />}
                        </span>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {editingPosting && (
        <PostingHtmlEditor
          title={editingPosting.title}
          initialHtml={postingHtml[editingPosting.id] ?? ''}
          onSave={(html) => {
            updatePostingHtml(editingPosting.id, html)
            setEditingId(null)
          }}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  )
}

/** 표 안의 작은 테두리 버튼. */
function SmallButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="whitespace-nowrap border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
    >
      {children}
    </button>
  )
}

/** 지원자 목록으로 이동하는 버튼. */
function ApplicantsButton({ onClick }: { onClick: () => void }) {
  return <SmallButton onClick={onClick}>지원자 목록</SmallButton>
}

/** 남은 일수를 D-3 / D-Day 형식으로. */
function formatDday(daysLeft: number): string {
  return daysLeft === 0 ? 'D-Day' : `D-${daysLeft}`
}

export default JobPostings
