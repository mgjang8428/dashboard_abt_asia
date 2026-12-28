import ConfirmDialog from '../../../../../../components/ConfirmDialog.tsx'
import { useDeleteConfirm } from '../hooks/useDeleteConfirm.ts'

interface Props {
  name: string
  /** 이 지원자를 저장하는 중. */
  saving: boolean
  onDelete: () => void
}

/** 삭제 버튼과 확인 창. */
function DeleteApplicant({ name, saving, onDelete }: Props) {
  const { confirming, request, cancel, confirm } = useDeleteConfirm(onDelete)

  return (
    <>
      <button type="button" onClick={request} disabled={saving} className="border border-gray-300 bg-white text-red-700 hover:bg-red-50">
        삭제
      </button>
      {confirming && (
        <ConfirmDialog
          title="지원자 삭제"
          message={`${name} 지원자를 삭제할까요? 보드에서 사라지고 화면에서 되돌릴 수 없습니다`}
          confirmLabel="삭제"
          danger
          onConfirm={confirm}
          onCancel={cancel}
        />
      )}
    </>
  )
}

export default DeleteApplicant
