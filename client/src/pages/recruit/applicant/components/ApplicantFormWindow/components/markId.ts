import type { AutofillField } from '../../../../../../model/recruit/resumeAutofill.ts'

/** 칸과 그 아래의 표시를 잇는 id. */
export const markId = (name: AutofillField) => `applicant-${name}-mark`
