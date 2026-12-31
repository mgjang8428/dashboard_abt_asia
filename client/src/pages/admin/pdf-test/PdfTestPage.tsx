// 임시: 명세 0012의 1단계 실험용 화면.
// 지우는 방법: pages/admin/pdf-test 폴더를 지우고, AdminRoutes.tsx와 useAdminPage.ts의 pdfTest를 뺀다.
import { usePdfTest } from './hooks/usePdfTest.ts'

function PdfTestPage() {
  const { state, forceMain, setForceMain, read } = usePdfTest()

  return (
    <>
      <h3>PDF 읽기 실험 (임시)</h3>
      <p className="text-sm text-gray-500">
        지어낸 내용의 PDF로만 확인하세요. 파일과 읽은 글자는 서버로 보내지 않습니다.
      </p>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={forceMain} onChange={(event) => setForceMain(event.target.checked)} />
        worker를 쓰지 않고 main thread로 읽기
      </label>
      <input
        type="file"
        accept=".pdf,application/pdf"
        aria-label="PDF 파일"
        className="text-sm"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // 같은 파일을 다시 골라도 읽는다
          event.target.value = ''
          if (file) void read(file)
        }}
      />

      {state.status === 'reading' && <p className="text-sm text-gray-500">읽는 중...</p>}

      {(state.status === 'done' || state.status === 'failed') && (
        <p className="text-sm">
          파일 크기 {state.size.toLocaleString()}바이트 · 걸린 시간 {Math.round(state.elapsed)}ms
        </p>
      )}

      {state.status === 'failed' && (
        <p role="alert" className="text-sm text-red-700">
          실패: {state.kind} (에러 이름: {state.errorName ?? '없음'})
        </p>
      )}

      {state.status === 'done' && (
        <>
          <p className="text-sm">
            {state.result.pageCount}쪽{state.result.truncated && ' (앞의 30쪽만 읽음)'} · 읽은 방식{' '}
            {state.result.mode}
          </p>
          <pre className="overflow-x-auto rounded-xs border border-gray-200 bg-white p-3 text-sm whitespace-pre-wrap">
            {state.result.lines.join('\n')}
          </pre>
        </>
      )}
    </>
  )
}

export default PdfTestPage
