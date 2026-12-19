import { useState } from 'react'
import { roles, useUserStore, type Role } from '../../stores/userStore.ts'

/** 시연 조작: 권한 변경. 드롭다운에서 고른 뒤 적용을 누르면 권한이 바뀐다. */
function RoleControl() {
  const role = useUserStore((state) => state.role)
  const setRole = useUserStore((state) => state.setRole)
  const [draft, setDraft] = useState<Role>(role)

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="prototype-role">권한 변경</label>
      <div className="flex gap-2">
        <select
          id="prototype-role"
          value={draft}
          onChange={(e) => setDraft(e.target.value as Role)}
          className="flex-1"
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setRole(draft)}>
          적용
        </button>
      </div>
    </div>
  )
}

export default RoleControl
