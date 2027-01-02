import { useOpenResume } from '../hooks/useOpenResume.ts'

/** 확대, 글자 복사, 링크를 쓸 수 있게 PDF를 새 탭에 여는 버튼. */
function ResumeOpenButton({ file }: { file: File }) {
  const open = useOpenResume(file)

  return (
    <button type="button" onClick={open} className="shrink-0 bg-transparent px-2 py-1 font-semibold text-blue-600 hover:bg-blue-50">
      크게 보기
    </button>
  )
}

export default ResumeOpenButton
