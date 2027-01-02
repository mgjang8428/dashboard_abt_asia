import ConfirmDialog from '../../components/ConfirmDialog.tsx'
import WidgetCard from './components/WidgetCard/WidgetCard.tsx'
import WidgetFormDialog from './components/WidgetFormDialog/WidgetFormDialog.tsx'
import { useDashboard } from './hooks/useDashboard.ts'

function DashboardPage() {
  const {
    loadState,
    loadError,
    widgets,
    isAdmin,
    formTarget,
    deleteTarget,
    deleting,
    deleteError,
    retry,
    openForm,
    closeForm,
    save,
    askDelete,
    cancelDelete,
    confirmDelete,
  } = useDashboard()

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3>대시보드</h3>
        {isAdmin && loadState === 'ready' && (
          <button type="button" onClick={() => openForm('new')} disabled={deleting}>
            칸 추가
          </button>
        )}
      </div>

      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중</p>}

      {loadState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            {loadError}
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {deleteError && (
        <p role="alert" className="text-sm text-red-700">
          {deleteError}
        </p>
      )}

      {loadState === 'ready' && widgets.length === 0 && (
        <p className="text-sm text-gray-500">
          {isAdmin ? '아직 칸이 없습니다. 칸 추가를 눌러 만들어 주세요' : '아직 칸이 없습니다'}
        </p>
      )}

      {loadState === 'ready' && widgets.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {widgets.map((widget) => (
            <WidgetCard
              key={widget.widget_id}
              widget={widget}
              canManage={isAdmin}
              busy={deleting}
              onEdit={openForm}
              onDelete={askDelete}
            />
          ))}
        </div>
      )}

      {formTarget && (
        <WidgetFormDialog widget={formTarget === 'new' ? null : formTarget} onSave={save} onClose={closeForm} />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="칸 삭제"
          message={`'${deleteTarget.title}' 칸을 삭제할까요? 화면에서 되돌릴 수 없습니다`}
          confirmLabel="삭제"
          danger
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
        />
      )}
    </>
  )
}

export default DashboardPage
