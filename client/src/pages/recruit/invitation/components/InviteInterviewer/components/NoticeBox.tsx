import type { InviteNotice } from '../../../../../../store/recruit/inviteStore.ts'

/** 확인을 받는 안내 상자. */
function NoticeBox({ notice, saving, onActivate }: { notice: InviteNotice; saving: boolean; onActivate: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-1 rounded-md bg-blue-50 p-3 text-sm break-words">
      {notice.kind === 'NOT_REGISTERED' ? (
        <>
          <p className="font-semibold text-blue-700">아직 등록되지 않은 이메일이에요</p>
          <p>초대하면 멤버로도 함께 등록돼요.</p>
          {!notice.isCompanyEmail && <p>회사 메일이 아니에요.</p>}
        </>
      ) : (
        <>
          <p className="font-semibold break-all text-blue-700">{notice.name} 님</p>
          <p>
            {notice.kind === 'BLOCKED'
              ? '차단된 계정이에요. 활성으로 바꾸고 초대할까요?'
              : '이미 초대됐지만 차단된 계정이에요. 활성으로 바꿀까요?'}
          </p>
          <button type="button" disabled={saving} onClick={onActivate} className="mt-1">
            {notice.kind === 'BLOCKED' ? '활성으로 바꾸고 초대' : '활성으로 바꾸기'}
          </button>
        </>
      )}
    </div>
  )
}

export default NoticeBox
