import { create } from 'zustand'
import { initialApplicants, type Applicant } from '../prototype/mockApplicants.ts'
import { initialPostingHtml } from '../prototype/mockRecruit.ts'

interface RecruitState {
  /** 지원자 목록에서 볼 공고 id. 공고 목록에서 '지원자 목록'을 누르면 정해진다. */
  selectedPostingId: string | null
  setSelectedPostingId: (id: string | null) => void
  /** 모든 공고의 지원자. 지금은 시연용 데이터에서 시작하고, 등록·수정은 화면을 새로고침하면 사라진다. */
  applicants: Applicant[]
  addApplicant: (applicant: Applicant) => void
  updateApplicant: (applicant: Applicant) => void
  /** 공고 id → 공고 원본 HTML. 관리자가 원본 편집에서 고친다. 새로고침하면 처음 값으로 돌아간다. */
  postingHtml: Record<string, string>
  updatePostingHtml: (postingId: string, html: string) => void
}

/** 채용 메뉴의 상태를 관리한다. 공고 목록과 지원자 목록이 함께 쓴다. */
export const useRecruitStore = create<RecruitState>()((set) => ({
  selectedPostingId: null,
  setSelectedPostingId: (id) => set({ selectedPostingId: id }),
  applicants: initialApplicants,
  addApplicant: (applicant) => set((state) => ({ applicants: [...state.applicants, applicant] })),
  updateApplicant: (applicant) =>
    set((state) => ({ applicants: state.applicants.map((a) => (a.id === applicant.id ? applicant : a)) })),
  postingHtml: initialPostingHtml,
  updatePostingHtml: (postingId, html) => set((state) => ({ postingHtml: { ...state.postingHtml, [postingId]: html } })),
}))
