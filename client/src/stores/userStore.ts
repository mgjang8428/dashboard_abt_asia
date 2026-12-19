import { create } from 'zustand'

/** 권한 목록. 권한에 따라 보이는 메뉴가 달라질 예정이다. */
export const roles = ['관리자', '대표', 'C레벨', '파트장', '일반'] as const
export type Role = (typeof roles)[number]

/** 경영 대시보드의 인건비 항목(인건비 영역, AI 요약의 인건비 줄)을 볼 수 있는 권한. 관리자는 모든 항목을 본다. */
export const laborCostRoles: readonly Role[] = ['관리자', '대표']

interface UserState {
  /** 접속한 유저 이름. 사내에서 쓰는 영어 닉네임. 지금은 임시 값. */
  name: string
  /** 한글 이름. 지금은 임시 값. */
  koreanName: string
  /** 접속한 유저 이메일. 지금은 임시 값. */
  email: string
  /** 법인명 */
  corporation: string
  /** 팀. 없으면 '-' */
  team: string
  /** 파트. 없으면 '-' */
  part: string
  /** 직책. 없으면 '-' */
  position: string
  role: Role
  setRole: (role: Role) => void
}

/** 접속한 유저 정보를 관리한다. */
export const useUserStore = create<UserState>()((set) => ({
  name: 'Jane Doe',
  koreanName: 'OOO',
  email: 'OOO@proto-abt.co.kr',
  corporation: '(주) 에이비티아시아',
  team: '-',
  part: '-',
  position: '-',
  role: '대표',
  setRole: (role) => set({ role }),
}))
