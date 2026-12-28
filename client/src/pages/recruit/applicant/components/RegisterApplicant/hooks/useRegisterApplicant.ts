import type { NewApplicant } from '../../../../../../model/recruit/applicantApi.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { useShownApplicants } from '../../../../hooks/useShownApplicants.ts'

/** 지원자 등록 창에 넘길 값. */
export function useRegisterApplicant() {
  const applicants = useShownApplicants()

  return {
    /** 펼친 공고의 지원자 이름. 등록할 때 같은 이름을 확인한다. */
    names: applicants.map(({ name }) => name),
    onSave: (applicant: NewApplicant) => useRecruitStore.getState().addApplicant(applicant),
  }
}
