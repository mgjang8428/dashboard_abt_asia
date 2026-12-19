import { create } from 'zustand'

/** 권한 목록. 권한에 따라 보이는 메뉴가 달라질 예정이다. */
export const roles = ['대표', 'C레벨', '파트장', '일반'] as const
export type Role = (typeof roles)[number]

interface UserState {
  /** 접속한 유저 이름. 지금은 임시 값. */
  name: string
  /** 접속한 유저 이메일. 지금은 임시 값. */
  email: string
  role: Role
  setRole: (role: Role) => void
}

/** 접속한 유저 정보를 관리한다. */
export const useUserStore = create<UserState>()((set) => ({
  name: 'OOO',
  email: 'OOO@proto-abt.co.kr',
  role: '대표',
  setRole: (role) => set({ role }),
}))
