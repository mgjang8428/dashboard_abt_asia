import { useState } from 'react'
import { CLOSING_SOON_DAYS, jobPostings, type JobPostingStatus } from '../../../../prototype/mockRecruit.ts'
import { useMenuStore } from '../../../../stores/menuStore.ts'
import { useRecruitStore } from '../../../../stores/recruitStore.ts'
import { useUserStore } from '../../../../stores/userStore.ts'
import { pushHistory } from '../../../../utils/history.ts'
import ApplicantCounts from './components/ApplicantCounts.tsx'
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
 * 아래 표는 진행중/마감 탭으로 나눠 부서별로 묶어 보여준다. 지금은 시연용 데이터.
 */
function JobPostings() {
  const [tab, setTab] = useState<JobPostingStatus>('진행중')
  const select = useMenuStore((state) => state.select)
  const setSelectedPostingId = useRecruitStore((state) => state.setSelectedPostingId)
  const postingHtml = useRecruitStore((state) => state.postingHtml)
  const updatePostingHtml = useRecruitStore((state) => state.updatePostingHtml)
  const isAdmin = useUserStore((state) => state.role) === '관리자'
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

  /** 부서 이름 → 그 부서의 공고 수. 표에서 부서 칸을 합칠 때 쓴다. */
  const countByDepartment = new Map<string, number>()
  for (const posting of postings) {
    countByDepartment.set(posting.department, (countByDepartment.get(posting.department) ?? 0) + 1)
  }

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
                <ApplicantsButton onClick={() => goToApplicants(posting.id)} />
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
          {/* table-fixed: 열 너비를 고정해 열들이 왼쪽부터 붙고, 남는 공간은 마지막 기간 열이 차지한다. */}
          <table id="recruit-postings-table" className="table-fixed">
            <thead>
              <tr>
                <th className="w-36">부서</th>
                <th className="w-24">직무</th>
                <th className="w-32">경력</th>
                <th className="w-72">공고명</th>
                <th className="w-52">지원자</th>
                <th>기간</th>
                <th className={isAdmin ? 'w-52' : 'w-32'} />
              </tr>
            </thead>
            <tbody>
              {postings.map((posting, i) => {
                // 부서가 바뀌는 첫 줄에만 부서 칸을 그리고, 그 부서의 공고 수만큼 세로로 합친다.
                const isFirstOfDepartment = i === 0 || postings[i - 1].department !== posting.department
                return (
                  <tr key={posting.id} id={`recruit-postings-row-${posting.id}`}>
                    {isFirstOfDepartment && (
                      <td rowSpan={countByDepartment.get(posting.department)} className={`align-top font-medium ${tab === '마감' ? 'text-gray-400' : 'text-gray-900'}`}>
                        {posting.department}
                      </td>
                    )}
                    <td>{posting.job}</td>
                    <td>{posting.career}</td>
                    <td>{posting.title}</td>
                    <td>
                      <ApplicantCounts postingId={posting.id} />
                    </td>
                    <td className="whitespace-nowrap">
                      {posting.startDate} ~ {posting.endDate}
                      {posting.status === '진행중' && (
                        <span className="ml-2 text-xs text-gray-500">{formatDday(posting.daysLeft)}</span>
                      )}
                    </td>
                    <td className="text-right">
                      <span className="inline-flex gap-2">
                        {isAdmin && (
                          <SmallButton onClick={() => setEditingId(posting.id)}>원본 편집</SmallButton>
                        )}
                        <ApplicantsButton onClick={() => goToApplicants(posting.id)} />
                      </span>
                    </td>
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
