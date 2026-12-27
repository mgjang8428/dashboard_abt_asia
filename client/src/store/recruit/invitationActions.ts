import { cancelInvitation, createInvitation, type InterviewerList } from '../../model/recruit/invitationApi.ts'
import { reason } from './errorReason.ts'
import type { RecruitState, Requests } from './recruitStore.ts'

/** 면접관 초대와 취소. */
export interface InvitationSlice {
  /** 초대나 취소를 저장하는 중. 그동안 다시 초대하거나 취소할 수 없다. */
  savingInvitation: boolean
  /** 초대를 취소하지 못한 이유. 보드를 다시 불러오면 지운다. */
  cancelError: string | null
  /** 면접관을 초대하고 면접관만 바꾼다. 저장 중이라 보내지 않았으면 false, 실패하면 에러를 던진다. */
  inviteInterviewer: (postingId: string, employeeId: number) => Promise<boolean>
  /** 펼친 공고의 초대를 취소하고 면접관만 바꾼다. */
  cancelInterviewer: (invitationId: number) => Promise<void>
}

type InvitationActions = Pick<InvitationSlice, 'inviteInterviewer' | 'cancelInterviewer'>

/** recruitStore의 면접관 초대 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createInvitationActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: Requests,
): InvitationActions {
  /** 초대나 취소의 결과를 그 공고의 보드에 넣는다. 보드는 다시 부르지 않는다. */
  function showInterviewers(postingId: string, { interviewers, invitations }: InterviewerList) {
    const { board, boardState, expandedId } = get()
    if (expandedId !== postingId) return
    if (board?.invitations) set({ board: { ...board, interviewers, invitations } })
    // 저장하기 전에 읽기 시작한 보드는 옛 값일 수 있어 다시 읽는다
    else if (boardState === 'loading') void get().loadBoard()
  }

  return {
    async inviteInterviewer(postingId, employeeId) {
      if (get().savingInvitation) return false
      set({ savingInvitation: true, cancelError: null })
      try {
        showInterviewers(postingId, await createInvitation(postingId, employeeId))
        return true
      } finally {
        set({ savingInvitation: false })
      }
    },

    async cancelInterviewer(invitationId) {
      const { expandedId: postingId, savingInvitation } = get()
      if (!postingId || savingInvitation) return
      const list = requests.list
      set({ savingInvitation: true, cancelError: null })
      try {
        showInterviewers(postingId, await cancelInvitation(invitationId))
      } catch (error) {
        console.error(error)
        if (list === requests.list && get().expandedId === postingId) {
          set({ cancelError: reason(error, '초대를 취소하지 못했습니다. 다시 시도해 주세요') })
        }
      } finally {
        set({ savingInvitation: false })
      }
    },
  }
}
