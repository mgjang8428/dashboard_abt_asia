import { toSrcDoc } from '../../../../../../model/recruit/postingBody.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'

/** 펼친 공고의 본문 상태와 다시 불러오기. */
export function usePostingBody() {
  const state = useRecruitStore((s) => s.bodyState)
  const error = useRecruitStore((s) => s.bodyError)
  const bodyHtml = useRecruitStore((s) => s.bodyHtml)

  return {
    state,
    error,
    /** 본문을 받기 전에는 null, 비어 있으면 빈 문자열. */
    srcDoc: bodyHtml === null ? null : bodyHtml.trim() === '' ? '' : toSrcDoc(bodyHtml),
    onRetry: () => void useRecruitStore.getState().loadBody(),
  }
}
