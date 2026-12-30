import {
  cancelInvitation,
  createInvitation,
  type Confirmation,
  type Invitation,
  type InviteResult,
} from '../../model/recruit/invitationApi.ts'
import type { BoardSync, Save } from './boardSync.ts'
import type { RecruitState } from './recruitStore.ts'

/** 면접관 초대와 취소. */
export interface InvitationSlice {
  /** 초대나 취소를 저장하는 중. 그동안 다시 초대하거나 취소할 수 없다. */
  savingInvitation: boolean
  /** 이메일로 초대하고 인원 수와 목록만 바꾼다. 저장 중이라 보내지 않았으면 null, 실패하면 에러를 던진다. */
  inviteInterviewer: (postingId: string, email: string, confirmation?: Confirmation) => Promise<InviteResult | null>
  /** 초대를 취소하고 인원 수와 목록만 바꾼다. 저장 중이라 보내지 않았으면 false, 실패하면 에러를 던진다. */
  cancelInterviewer: (postingId: string, invitationId: number) => Promise<boolean>
}

type InvitationActions = Pick<InvitationSlice, 'inviteInterviewer' | 'cancelInterviewer'>

/** recruitStore의 면접관 초대 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createInvitationActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  sync: BoardSync,
): InvitationActions {
  /** 초대나 취소의 결과를 그 공고의 보드에 넣는다. */
  function showInvitations(save: Save, invitations: Invitation[]) {
    save.apply((board) =>
      board.invitations ? { ...board, invitations, interviewer_count: invitations.length } : board,
    )
  }

  return {
    async inviteInterviewer(postingId, email, confirmation) {
      if (get().savingInvitation) return null
      set({ savingInvitation: true })
      const save = sync.beginSave(postingId)
      try {
        const result = await createInvitation(postingId, email, confirmation)
        if ('invitations' in result) showInvitations(save, result.invitations)
        return result
      } finally {
        set({ savingInvitation: false })
        void save.end()
      }
    },

    async cancelInterviewer(postingId, invitationId) {
      if (get().savingInvitation) return false
      set({ savingInvitation: true })
      const save = sync.beginSave(postingId)
      try {
        showInvitations(save, (await cancelInvitation(invitationId)).invitations)
        return true
      } finally {
        set({ savingInvitation: false })
        void save.end()
      }
    },
  }
}
