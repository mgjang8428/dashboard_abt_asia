import { jobPostings } from './mockRecruit.ts'

/** 지원자 시연용 데이터. 공고마다 2~5명을 정해진 규칙으로 만든다(새로고침해도 같다). */

/** 관리자가 지원자에게 붙이는 태그. */
export const applicantTags = ['검토 전', '서류합격', '실무면접', '보류', '불합격'] as const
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
  /** 태그. 모든 지원자에게 하나씩 있고, 기본은 검토 전. */
  tag: ApplicantTag
  /** 관리자가 남긴 메모. 빈 문자열이면 메모 없음. */
  memo: string
  /** 이력서 PDF 링크. 빈 문자열이면 등록 안 됨. */
  resumeUrl: string
  /** 희망 연봉(만 원). null이면 입력 안 됨. 볼 수 있는 권한은 salaryRoles. */
  desiredSalary: number | null
  /** 아래는 상세 정보 창에서 보는 항목. 빈 값이면 '-'로 보여준다. */
  /** 연락처. 예: 010-1234-5678 */
  phone: string
  /** 최종 학력. 예: 학사 · 컴퓨터공학 */
  education: string
  /** 총 경력(년). 0이면 신입, null이면 입력 안 됨. */
  careerYears: number | null
  /** 최근 직장. 신입이면 빈 문자열. */
  recentCompany: string
  /** 입사 가능 시기. 예: 즉시, 1개월 이내 */
  availableDate: string
}

/** 총 경력 표시. 예: 0 → '신입', 3 → '3년', null → '-' */
export function formatCareer(years: number | null): string {
  return years === null ? '-' : years === 0 ? '신입' : `${years}년`
}

/** 희망 연봉 표시. 예: 4500 → '4,500만 원', null → '-' */
export function formatSalary(salary: number | null): string {
  return salary === null ? '-' : `${salary.toLocaleString()}만 원`
}

/** 시연용 이름. 실존 인물과 관계없다. */
const names = [
  '김민준', '이서연', '박지호', '최수아', '정예준', '강하은', '조도윤', '윤지우', '장서준', '임하린',
  '한지민', '오태윤', '서유진', '신동현', '권나연', '황민재', '안소율', '송현우', '류채원', '전우진',
]

/** 시연용 메모. 지원자 세 명 중 한 명꼴로 붙인다. */
const memos = [
  '포트폴리오 완성도가 높음. 실무 경험 확인 필요.',
  '커뮤니케이션 역량이 좋음. 협업 경험 위주로 질문 예정.',
  '이전 회사 재직 기간이 짧아 사유 확인 필요.\n면접 시 질문할 것.',
  '추천 지원자. 팀장 면접 일정 조율 중.',
  '입사 가능일이 3개월 뒤라 일정 확인 필요.',
]

/** 시연용 학력·직장·입사 가능 시기. 실존 회사와 관계없다. */
const educations = ['학사 · 컴퓨터공학', '석사 · 경영학', '학사 · 산업디자인', '전문학사 · 정보통신', '학사 · 경제학']
const companies = ['A사 (IT 서비스)', 'B사 (제조)', 'C사 (스타트업)', 'D사 (금융)', 'E사 (컨설팅)']
/** 입사 가능 시기 선택지. 등록/수정 창에서도 쓴다. */
export const availableDates = ['즉시', '1개월 이내', '2개월 이내', '협의']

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
      // 시연용 태그: 관리자가 붙여 둔 것처럼 정한다. 모든 지원자에게 태그가 하나씩 있다(기본은 검토 전).
      // 마감 공고: 검토가 끝났으므로 실무면접·보류·불합격 1/3씩.
      // 진행중 공고: 검토 전 30%, 서류합격 20%, 실무면접 20%, 보류 20%, 불합격 10% 정도로 섞는다.
      const tag: ApplicantTag =
        posting.status === '마감'
          ? (['실무면접', '보류', '불합격'] as const)[random(3)]
          : (['검토 전', '검토 전', '검토 전', '서류합격', '서류합격', '실무면접', '실무면접', '보류', '보류', '불합격'] as const)[random(10)]

      applicants.push({
        id: `${posting.id}-${i + 1}`,
        postingId: posting.id,
        name,
        email: `applicant${String(nameIndex).padStart(2, '0')}@example.com`,
        appliedDate: formatDate(applied),
        tag,
        // 난수를 더 쓰면 다른 값들이 바뀌므로, 메모는 순번으로 정한다.
        memo: nameIndex % 3 === 0 ? memos[(nameIndex / 3) % memos.length] : '',
        // 시연용 링크. 실제로 열리지 않는다.
        resumeUrl: `https://example.com/resume/${posting.id}-${i + 1}.pdf`,
        // 3,500만~7,400만 원 사이, 100만 원 단위. 난수를 더 쓰지 않도록 순번으로 정한다.
        desiredSalary: 3500 + ((nameIndex * 1300) % 4000),
        // 상세 정보도 난수를 더 쓰지 않도록 순번으로 정한다.
        phone: `010-${1000 + ((nameIndex * 1373) % 9000)}-${1000 + ((nameIndex * 7919) % 9000)}`,
        education: educations[nameIndex % educations.length],
        careerYears: (nameIndex * 3) % 11,
        recentCompany: (nameIndex * 3) % 11 === 0 ? '' : companies[nameIndex % companies.length],
        availableDate: availableDates[nameIndex % availableDates.length],
      })
    }
  }
  return applicants
}

/** 처음 보여줄 지원자 목록. */
export const initialApplicants: Applicant[] = createApplicants()
