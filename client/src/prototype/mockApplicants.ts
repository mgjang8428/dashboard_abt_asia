import { jobPostings } from './mockRecruit.ts'

/** 지원자 시연용 데이터. 공고마다 2~5명을 정해진 규칙으로 만든다(새로고침해도 같다). */

/** 전형 단계. */
export const applicantStages = ['서류 검토', '1차 면접', '2차 면접', '최종 합격', '불합격'] as const
export type ApplicantStage = (typeof applicantStages)[number]

/** 관리자가 지원자에게 붙이는 태그. 전형 단계와는 따로 관리한다. */
export const applicantTags = ['신규', '보류', '탈락'] as const
export type ApplicantTag = (typeof applicantTags)[number]

/** 지원자. */
export interface Applicant {
  id: string
  /** 지원한 공고 id */
  postingId: string
  name: string
  email: string
  /** 지원일. 예: 2026.12.01 */
  appliedDate: string
  stage: ApplicantStage
  /** 태그. 모든 지원자에게 하나씩 있고, 기본은 신규. */
  tag: ApplicantTag
}

/** 시연용 이름. 실존 인물과 관계없다. */
const names = [
  '김민준', '이서연', '박지호', '최수아', '정예준', '강하은', '조도윤', '윤지우', '장서준', '임하린',
  '한지민', '오태윤', '서유진', '신동현', '권나연', '황민재', '안소율', '송현우', '류채원', '전우진',
]

/** 항상 같은 순서의 난수를 내는 간단한 생성기. 새로고침해도 데이터가 바뀌지 않게 한다. */
function createRandom(seed: number) {
  let value = seed
  return (max: number) => {
    value = (value * 1103515245 + 12345) % 2147483648
    // 아래쪽 비트는 규칙적으로 반복되므로 위쪽 비트를 쓴다.
    return Math.floor(value / 65536) % max
  }
}

/** 2026.12.01 → Date */
function parseDate(text: string): Date {
  const [y, m, d] = text.split('.').map(Number)
  return new Date(y, m - 1, d)
}

/** Date → 2026.12.01 */
export function formatDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}.${m}.${d}`
}

function createApplicants(): Applicant[] {
  const random = createRandom(42)
  const today = new Date()
  const applicants: Applicant[] = []
  let nameIndex = 0

  for (const posting of jobPostings) {
    const count = 2 + random(4)
    const start = parseDate(posting.startDate)
    // 지원일은 공고 시작일부터 (마감일과 오늘 중 빠른 날) 사이.
    const last = posting.status === '마감' ? parseDate(posting.endDate) : today
    const spanDays = Math.max(0, Math.floor((last.getTime() - start.getTime()) / 86_400_000))

    for (let i = 0; i < count; i++) {
      const name = names[nameIndex % names.length]
      nameIndex++
      const applied = new Date(start)
      applied.setDate(applied.getDate() + random(spanDays + 1))
      // 마감 공고는 전형이 끝난 단계(합격/불합격) 위주, 진행중 공고는 서류·면접 단계 위주.
      const stage: ApplicantStage =
        posting.status === '마감'
          ? (['최종 합격', '불합격', '불합격'] as const)[random(3)]
          : (['서류 검토', '서류 검토', '1차 면접', '2차 면접'] as const)[random(4)]

      // 시연용 태그: 관리자가 붙여 둔 것처럼 정한다. 모든 지원자에게 태그가 하나씩 있다(기본은 신규).
      // 마감 공고: 불합격자는 탈락, 나머지는 신규.
      // 진행중 공고: 신규 40%, 보류 30%, 탈락 30% 정도로 섞는다.
      let tag: ApplicantTag
      if (posting.status === '마감') tag = stage === '불합격' ? '탈락' : '신규'
      else {
        const r = random(10)
        tag = r < 4 ? '신규' : r < 7 ? '보류' : '탈락'
      }

      applicants.push({
        id: `${posting.id}-${i + 1}`,
        postingId: posting.id,
        name,
        email: `applicant${String(nameIndex).padStart(2, '0')}@example.com`,
        appliedDate: formatDate(applied),
        stage,
        tag,
      })
    }
  }
  return applicants
}

/** 처음 보여줄 지원자 목록. */
export const initialApplicants: Applicant[] = createApplicants()
