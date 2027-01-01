// 임시 코드 (명세 0014의 7장 1단계 실험). 확인이 끝나면 지운다.
// 지울 것: 이 파일, SystemSettingPage.tsx의 import와 <PdfPreviewTrial />, test/pages/admin/setting/PdfPreviewTrial.test.tsx
import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react'

type Preview = { name: string; size: number; blobUrl: string; dataUrl: string | null }

const frameClass = 'h-[400px] w-full border border-gray-300 bg-white'

function Trial({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-lg font-bold">{title}</h4>
      {children}
    </div>
  )
}

function PdfPreviewTrial() {
  const [preview, setPreview] = useState<Preview | null>(null)
  const blobUrl = preview?.blobUrl

  // 파일을 바꾸거나 화면을 떠나면 blob URL을 해제한다
  useEffect(() => {
    if (!blobUrl) return
    return () => URL.revokeObjectURL(blobUrl)
  }, [blobUrl])

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || file.type !== 'application/pdf') {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview({ name: file.name, size: file.size, blobUrl: url, dataUrl: null })

    const reader = new FileReader()
    reader.onload = () => {
      // 그사이에 다른 파일을 골랐으면 버린다
      setPreview((prev) => (prev?.blobUrl === url ? { ...prev, dataUrl: reader.result as string } : prev))
    }
    reader.readAsDataURL(file)
  }

  return (
    <section className="mt-8 flex max-w-2xl flex-col gap-4">
      <h3>이력서 미리보기 실험 (임시)</h3>
      <p className="text-sm text-gray-500">지어낸 이력서만 골라 주세요. 파일은 이 브라우저 안에서만 열려요</p>
      <input type="file" accept="application/pdf" aria-label="실험할 PDF" onChange={choose} />
      <p className="text-sm">
        navigator.pdfViewerEnabled:{' '}
        {String(typeof navigator === 'undefined' ? undefined : navigator.pdfViewerEnabled)}
      </p>

      {preview && (
        <>
          <p className="text-sm">
            파일 이름: {preview.name} / 크기: {(preview.size / 1024 / 1024).toFixed(2)}MB
          </p>

          <Trial title="1번 iframe (blob 주소)">
            <iframe key={preview.blobUrl} src={preview.blobUrl} title="1번" className={frameClass} />
          </Trial>

          <Trial title="2번 iframe (data 주소)">
            {preview.dataUrl ? (
              <iframe key={preview.blobUrl} src={preview.dataUrl} title="2번" className={frameClass} />
            ) : (
              <p className="text-sm text-gray-500">파일을 읽는 중...</p>
            )}
          </Trial>

          <Trial title="3번 object">
            <object key={preview.blobUrl} data={preview.blobUrl} type="application/pdf" className={frameClass}>
              <p className="text-sm">3번은 안 보여요</p>
            </object>
          </Trial>

          <Trial title="4번 embed">
            <embed key={preview.blobUrl} src={preview.blobUrl} type="application/pdf" className={frameClass} />
          </Trial>

          <Trial title="5번 새 탭에서 열기">
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => window.open(preview.blobUrl)}>
                버튼으로 새 탭 열기
              </button>
              <a href={preview.blobUrl} target="_blank" className="text-blue-700 underline">
                링크로 새 탭 열기
              </a>
            </div>
          </Trial>
        </>
      )}
    </section>
  )
}

export default PdfPreviewTrial
