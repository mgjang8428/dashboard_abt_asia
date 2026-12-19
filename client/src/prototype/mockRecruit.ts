/** 채용 시연용 데이터. 실제 데이터가 붙기 전까지 쓴다. */

export type JobPostingStatus = '진행중' | '마감'

/** 채용 공고. */
export interface JobPosting {
  id: string
  department: string
  title: string
  /** 직무 분류. 예: MD, 마케팅 */
  job: string
  /** 경력 조건. 예: 신입, 인턴, 경력 3년 이상 */
  career: string
  /** 공고 시작일. 예: 2026.12.01 */
  startDate: string
  /** 공고 마감일. 예: 2026.12.31 */
  endDate: string
  /** 마감까지 남은 일수. 0이면 오늘 마감, 음수면 마감이 지남. */
  daysLeft: number
  /** 마감일이 지났으면 마감, 아니면 진행중. */
  status: JobPostingStatus
}

/** 마감 임박으로 보는 기준(남은 일수). */
export const CLOSING_SOON_DAYS = 7

/** 오늘로부터 days일 뒤 날짜를 2026.12.31 형식으로. */
function dateFromToday(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}.${m}.${d}`
}

/**
 * 공고 하나를 만든다. 기간은 날짜를 고정하지 않고 오늘 기준 며칠 전/후로 정해,
 * 언제 시연해도 진행중/마감/마감 임박이 같게 보이게 한다.
 */
function posting(
  id: string,
  department: string,
  title: string,
  job: string,
  career: string,
  startOffset: number,
  endOffset: number,
): JobPosting {
  return {
    id,
    department,
    title,
    job,
    career,
    startDate: dateFromToday(startOffset),
    endDate: dateFromToday(endOffset),
    daysLeft: endOffset,
    status: endOffset < 0 ? '마감' : '진행중',
  }
}

/** 공고 목록. 같은 부서끼리 이어서 둔다. 직무, 경력, 기간은 시연용으로 정한 값. */
export const jobPostings: JobPosting[] = [
  posting('global-1', '글로벌사업팀', '쇼피/틱톡샵 MD', 'MD', '경력 2년 이상', -60, -20),
  posting('global-2', '글로벌사업팀', '글로벌 MD 인턴', 'MD', '인턴', -50, -15),
  posting('global-3', '글로벌사업팀', 'B2B 수출 담당자', '영업', '경력 3년 이상', -45, -10),
  posting('global-4', '글로벌사업팀', '일본 온라인 MD', 'MD', '경력 2년 이상', -20, 3),
  posting('global-5', '글로벌사업팀', '북미 틱톡샵·아마존 그로스 마케터', '마케팅', '경력 3년 이상', -10, 20),
  posting('global-6', '글로벌사업팀', '중남미 숏폼 인턴 (스페인어·포르투갈어)', '마케팅', '인턴', -14, 6),
  posting('global-7', '글로벌사업팀', '일본 마케팅 인턴', '마케팅', '인턴', -40, -5),
  posting('product-1', '상품기획팀', '패키지디자이너 (시니어)', '디자인', '경력 3년 이상', -7, 25),
  posting('product-2', '상품기획팀', '패키지디자이너 (경력 1~2년)', '디자인', '경력 1~2년', -12, 1),
  posting('product-3', '상품기획팀', '패키지디자인 인턴', '디자인', '인턴', -35, -8),
  posting('product-4', '상품기획팀', '상품기획 MD', 'MD', '경력 2년 이상', -3, 27),
  posting('domestic-1', '국내사업팀', '영상 콘텐츠 제작자 인턴', '콘텐츠', '인턴', -30, -3),
  posting('domestic-2', '국내사업팀', '브랜드마케터', '마케팅', '경력 무관', -40, -12),
  posting('domestic-3', '국내사업팀', '온라인 세일즈 MD', 'MD', '신입', -25, -2),
  posting('domestic-4', '국내사업팀', '퍼포먼스 마케터', '마케팅', '경력 3년 이상', -5, 14),
  posting('support-1', '경영지원팀', '재무회계', '재무', '경력 5년 이상', -50, -18),
  posting('support-2', '경영지원팀', '마케팅 디렉터 (국내외 총괄)', '마케팅', '경력 10년 이상', -30, 40),
  posting('support-3', '경영지원팀', '인사 담당자 (HRBP)', '인사', '경력 3년 이상', -2, 5),
  posting('scm-1', 'SCM팀', '물류 운영 담당자', 'SCM', '경력 1년 이상', -28, -1),
]

/**
 * 공고 원본(HTML) 시연용 템플릿. 실제로는 채용 페이지에 올라가는 공고 본문이 들어간다.
 * 공고 정보로 간단한 본문을 만든다.
 */
function createPostingHtml(posting: JobPosting): string {
  return `<h2>${posting.title}</h2>
<p>${posting.department}에서 함께할 ${posting.job} 담당자를 찾습니다.</p>

<h3>담당 업무</h3>
<ul>
  <li>${posting.job} 관련 업무 기획 및 운영</li>
  <li>유관 부서와의 협업 및 커뮤니케이션</li>
</ul>

<h3>자격 요건</h3>
<ul>
  <li>${posting.career}</li>
  <li>원활한 커뮤니케이션 능력</li>
</ul>

<h3>접수 기간</h3>
<p>${posting.startDate} ~ ${posting.endDate}</p>`
}

/** 공고 id → 공고 원본 HTML. 처음 보여줄 값. */
export const initialPostingHtml: Record<string, string> = Object.fromEntries(
  jobPostings.map((posting) => [posting.id, createPostingHtml(posting)]),
)
