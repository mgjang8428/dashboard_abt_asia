// 임시: 명세 0012의 1단계 실험용 화면.
// 지우는 방법: pages/admin/gemini-test와 test/pages/admin/gemini-test 폴더를 지우고,
// AdminRoutes.tsx, useAdminPage.ts, AdminRoutes.test.tsx의 geminiTest를 뺀다.
// extractResume과 resumeFile.ts는 이후 단계에서 쓰므로 남긴다.
import { useGeminiTest } from './hooks/useGeminiTest.ts'

const fields = [
  { key: 'name', label: '이름' },
  { key: 'email', label: '이메일' },
  { key: 'career_summary', label: '경력 요약' },
  { key: 'desired_salary', label: '희망 연봉' },
] as const

/** 밀리초. 하지 못한 단계는 '-'다. */
const time = (ms: number | null) => (ms === null ? '-' : `${Math.round(ms).toLocaleString()}ms`)

function GeminiTestPage() {
  const { state, read } = useGeminiTest()

  return (
    <>
      <h3>Gemini 읽기 실험 (임시)</h3>
      <div className="text-sm text-gray-500">
        <p className="text-red-700">시험 중입니다. 실제 지원자의 파일을 고르지 마세요</p>
        <p>고른 PDF는 Google Gemini로 보내 읽고, 이 앱에는 저장하지 않습니다</p>
      </div>

      {/* 잘못된 파일에 server가 어떻게 답하는지도 봐야 해서 파일 종류를 제한하지 않는다 */}
      <input
        type="file"
        aria-label="PDF 파일"
        className="text-sm"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // 같은 파일을 다시 골라도 읽는다
          event.target.value = ''
          if (file) void read(file)
        }}
      />

      {state.status === 'reading' && (
        <p role="status" className="text-sm text-gray-500">
          Gemini가 읽는 중...
        </p>
      )}

      {(state.status === 'done' || state.status === 'failed') && (
        <p className="text-sm">
          파일 크기 {state.size.toLocaleString()}바이트 · base64 길이 {state.base64Length?.toLocaleString() ?? '-'} · 변환{' '}
          {time(state.convertMs)} · 요청 {time(state.requestMs)}
        </p>
      )}

      {state.status === 'failed' && (
        <p role="alert" className="text-sm text-red-700">
          실패 (status {state.httpStatus ?? '없음'}): {state.message}
        </p>
      )}

      {state.status === 'done' && (
        <>
          <dl className="flex max-w-2xl flex-col gap-2 rounded-xs border border-gray-200 bg-white p-3 text-sm">
            {fields.map(({ key, label }) => (
              <div key={key}>
                <dt className="font-bold">{label}</dt>
                {state.result[key] === null ? (
                  <dd className="text-gray-400 italic">없음</dd>
                ) : (
                  <dd className="whitespace-pre-wrap">{state.result[key]}</dd>
                )}
              </div>
            ))}
          </dl>
          <p className="text-sm">
            invalid_fields: {state.result.invalid_fields.length > 0 ? state.result.invalid_fields.join(', ') : '없음'}
          </p>
        </>
      )}
    </>
  )
}

export default GeminiTestPage
