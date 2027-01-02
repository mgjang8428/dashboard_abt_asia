import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import {
  createApplicant,
  deleteApplicant,
  moveStage,
  updateApplicant,
  updateMemo,
  type NewApplicant,
} from '../../../src/model/recruit/applicantApi.ts'
import { cancelInvitation, createInvitation } from '../../../src/model/recruit/invitationApi.ts'
import {
  getBoard,
  getBoards,
  getPostingBody,
  getPostings,
  type Applicant,
  type Board,
  type PostingListItem,
} from '../../../src/model/recruit/postingApi.ts'
import { useAuthStore } from '../../../src/store/auth/authStore.ts'
import { selectBoard, selectBoardFailure, selectBoardState } from '../../../src/store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../src/store/recruit/recruitStore.ts'

vi.mock('../../../src/model/recruit/postingApi.ts')
vi.mock('../../../src/model/recruit/applicantApi.ts')
vi.mock('../../../src/model/recruit/invitationApi.ts')

const counts = { DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 }
const posting = (posting_id: string): PostingListItem => ({
  posting_id,
  title: `공고 ${posting_id}`,
  status: '진행',
  link: null,
  job: '',
  can_view_applicants: true,
  stage_counts: counts,
  overdue_count: 0,
})
const person = (applicant_id: number, fields: Partial<Applicant> = {}): Applicant => ({
  applicant_id,
  name: `지원자${applicant_id}`,
  stage: 'DOCUMENT',
  interview_round: 0,
  applied_on: '2026-12-01',
  career_summary: '',
  portfolio_link: null,
  days_in_stage: 1,
  is_overdue: false,
  memo: '',
  updated_at: 'u1',
  ...fields,
})
const board = (posting_id: string, ...applicants: Applicant[]): Board => ({
  posting: posting(posting_id),
  interviewer_count: 0,
  invitations: [],
  applicants,
})
const oldA = () => board('A', person(1))
const oldB = () => board('B', person(2))
/** 다른 사람이 한 명을 더 등록한 뒤의 A. */
const newA = () => board('A', person(1, { updated_at: 'other' }), person(3))

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

const state = () => useRecruitStore.getState()
const shown = () => selectBoard(state())
const boardState = () => selectBoardState(state())
const rowA = () => state().postings[0]

/** A를 펼친 채 받아 둔 뒤, 뒤에서 새로 받는 요청을 보낸 상태. */
async function reloading() {
  await state().open()
  const slow = deferred<Board>()
  vi.mocked(getBoard).mockReturnValueOnce(slow.promise)
  const loading = state().loadBoard()
  return { slow, loading }
}

describe('받아 둔 보드', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getPostings).mockImplementation(async () => [posting('A'), posting('B')])
    vi.mocked(getBoards).mockImplementation(async () => [oldA(), oldB()])
    vi.mocked(getBoard).mockImplementation(async (id) => (id === 'A' ? oldA() : oldB()))
    vi.mocked(getPostingBody).mockResolvedValue('<p></p>')
    state().reset()
    // 대부분의 테스트는 A를 펼쳐 둔 채 연다
    useRecruitStore.setState({ expandedId: 'A' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['펼친 채', '모두 접은 채'])('%s 열면 목록과 모든 보드를 응답을 기다리지 않고 한 번씩 부른다', async (mode) => {
    if (mode === '모두 접은 채') useRecruitStore.setState({ expandedId: null })
    vi.mocked(getPostings).mockReturnValue(deferred<PostingListItem[]>().promise)

    void state().open()

    expect(getPostings).toHaveBeenCalledTimes(1)
    expect(getBoards).toHaveBeenCalledTimes(1)
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('목록이 먼저 오면 보드를 기다리지 않고 보여주고, 받는 중에 펼쳐도 더 부르지 않는다', async () => {
    const slow = deferred<Board[]>()
    vi.mocked(getBoards).mockReturnValue(slow.promise)

    const opening = state().open()
    await vi.waitFor(() => expect(state().listState).toBe('ready'))
    expect(boardState()).toBe('loading')
    await state().togglePosting('B')
    expect(boardState()).toBe('loading')

    slow.resolve([oldA(), oldB()])
    await opening

    expect(shown()).toEqual(oldB())
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('모두 접은 채 열어도 받아 두어, 누르면 바로 보여준다', async () => {
    useRecruitStore.setState({ expandedId: null })
    await state().open()
    expect(state().expandedId).toBeNull()
    expect(getBoard).not.toHaveBeenCalled()

    void state().togglePosting('A')

    expect(shown()).toEqual(oldA())
  })

  it('보드가 먼저 와도 목록이 오기 전에는 담지 않고, 온 뒤에 보여준다', async () => {
    const slow = deferred<PostingListItem[]>()
    vi.mocked(getPostings).mockReturnValue(slow.promise)

    const opening = state().open()
    await Promise.resolve()
    expect(state().boards).toEqual({})

    slow.resolve([posting('A'), posting('B')])
    await opening

    expect(shown()).toEqual(oldA())
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('목록이 실패하면 받은 보드를 남기지 않는다', async () => {
    vi.mocked(getPostings).mockRejectedValue(new ApiError(500, 'CODE', '실패'))

    await state().open()

    expect(state().boards).toEqual({})
  })

  it('목록에 없거나 볼 수 없는 공고의 보드는 버린다', async () => {
    vi.mocked(getPostings).mockResolvedValue([posting('A'), { ...posting('B'), can_view_applicants: false }])
    vi.mocked(getBoards).mockResolvedValue([oldA(), oldB(), board('Z')])

    await state().open()

    expect(Object.keys(state().boards)).toEqual(['A'])
  })

  it('한꺼번에 받기에 실패해도 목록은 그대로이고 펼친 공고만 따로 받는다', async () => {
    vi.mocked(getBoards).mockRejectedValue(new ApiError(500, 'CODE', '실패'))

    await state().open()

    expect(state().listState).toBe('ready')
    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')
    expect(shown()).toEqual(oldA())
  })

  it('받아 둔 공고를 펼치면 바로 보여주고, 응답이 오면 카드와 인원 수를 바꾼다', async () => {
    await state().open()
    await state().togglePosting('B')
    const slow = deferred<Board>()
    vi.mocked(getBoard).mockClear().mockReturnValueOnce(slow.promise)

    const opening = state().togglePosting('A')
    expect(shown()).toEqual(oldA())
    // 이미 받는 중이면 또 부르지 않는다
    const again = state().loadBoard()
    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')

    slow.resolve(newA())
    await Promise.all([opening, again])

    expect(shown()).toEqual(newA())
    expect(rowA().stage_counts?.DOCUMENT).toBe(2)
    expect(state().postings.map((item) => item.posting_id)).toEqual(['A', 'B'])
  })

  it.each([
    ['그대로면 고른 카드를 두고', newA, 1],
    ['없어졌으면 상세를 닫고', () => board('A', person(3)), null],
  ])('조용히 바꿀 때 고른 지원자가 %s 실패 안내는 남긴다', async (_name, next, selected) => {
    const { slow, loading } = await reloading()
    state().toggleApplicant(1)
    useRecruitStore.setState({ moveError: '안내' })

    slow.resolve(next())
    await loading

    expect(state()).toMatchObject({ selectedId: selected, moveError: '안내' })
  })

  it.each([
    ['적던 메모가 있으면', () => state().changeMemo(1, '메모')],
    ['수정 창이 열려 있으면', () => state().setEditOpen(true)],
    [
      '저장 중이면',
      () => {
        vi.mocked(updateMemo).mockReturnValue(deferred<Applicant>().promise)
        state().changeMemo(1, '메모')
        void state().saveMemo(1)
      },
    ],
    [
      '요청 뒤에 저장이 끝났으면',
      async () => {
        vi.mocked(updateApplicant).mockResolvedValue(person(1))
        await state().editApplicant(1, 'u1', {})
      },
    ],
  ])('%s 늦게 온 보드로 바꾸지 않는다', async (_name, act) => {
    const { slow, loading } = await reloading()
    await act()
    const before = shown()

    slow.resolve(newA())
    await loading

    expect(shown()).toBe(before)
  })

  it('메모를 적는 중에 새 보드가 와도 처음 받은 updated_at으로 저장한다', async () => {
    const { slow, loading } = await reloading()
    state().changeMemo(1, '메모')
    slow.resolve(newA())
    await loading
    vi.mocked(updateMemo).mockResolvedValue(person(1))

    await state().saveMemo(1)

    expect(updateMemo).toHaveBeenCalledExactlyOnceWith({ applicant_id: 1, updated_at: 'u1', memo: '메모' })
  })

  const input = { posting_id: 'A' } as NewApplicant
  const invitations = [{ invitation_id: 1, name: '면접관', email: 'a@example.com' }]
  const saves: [string, () => Promise<() => Promise<unknown>>, object][] = [
    [
      '등록',
      async () => {
        const slow = deferred<Applicant>()
        vi.mocked(createApplicant).mockReturnValue(slow.promise)
        const saving = state().addApplicant(input)
        return async () => {
          slow.resolve(person(9))
          await saving
        }
      },
      { applicants: [{ applicant_id: 1 }, { applicant_id: 9 }] },
    ],
    [
      '옮기기',
      async () => {
        const slow = deferred<Applicant>()
        vi.mocked(moveStage).mockReturnValue(slow.promise)
        const saving = state().moveApplicant(1, 'ONBOARDING')
        return async () => {
          slow.resolve(person(1, { stage: 'ONBOARDING' }))
          await saving
        }
      },
      { applicants: [{ stage: 'ONBOARDING' }] },
    ],
    [
      '정보 수정',
      async () => {
        const slow = deferred<Applicant>()
        vi.mocked(updateApplicant).mockReturnValue(slow.promise)
        const saving = state().editApplicant(1, 'u1', { name: '새 이름' })
        return async () => {
          slow.resolve(person(1, { name: '새 이름' }))
          await saving
        }
      },
      { applicants: [{ name: '새 이름' }] },
    ],
    [
      '메모',
      async () => {
        const slow = deferred<Applicant>()
        vi.mocked(updateMemo).mockReturnValue(slow.promise)
        state().changeMemo(1, '메모')
        const saving = state().saveMemo(1)
        return async () => {
          slow.resolve(person(1, { memo: '메모' }))
          await saving
        }
      },
      { applicants: [{ memo: '메모' }] },
    ],
    [
      '삭제',
      async () => {
        const slow = deferred<void>()
        vi.mocked(deleteApplicant).mockReturnValue(slow.promise)
        const saving = state().removeApplicant(1)
        return async () => {
          slow.resolve()
          await saving
        }
      },
      { applicants: [] },
    ],
    [
      '초대',
      async () => {
        const slow = deferred<{ result: 'INVITED'; invitations: typeof invitations }>()
        vi.mocked(createInvitation).mockReturnValue(slow.promise)
        const saving = state().inviteInterviewer('A', 'a@example.com')
        return async () => {
          slow.resolve({ result: 'INVITED', invitations })
          await saving
        }
      },
      { interviewer_count: 1 },
    ],
    [
      '초대 취소',
      async () => {
        useRecruitStore.setState({ boards: { ...state().boards, A: { ...oldA(), interviewer_count: 1 } } })
        const slow = deferred<{ invitations: typeof invitations }>()
        vi.mocked(cancelInvitation).mockReturnValue(slow.promise)
        const saving = state().cancelInterviewer('A', 1)
        return async () => {
          slow.resolve({ invitations: [] })
          await saving
        }
      },
      { interviewer_count: 0 },
    ],
  ]

  it.each(saves)('다른 공고를 펼친 뒤 %s가 끝나도 원래 공고의 보드에 넣는다', async (_name, start, expected) => {
    await state().open()
    const finish = await start()
    await state().togglePosting('B')

    await finish()

    expect(shown()).toEqual(oldB())
    const saved = state().boards.A
    // 접었다 펼치면 응답이 오기 전에도 저장한 내용이 보인다
    vi.mocked(getBoard).mockReturnValue(deferred<Board>().promise)
    void state().togglePosting('A')
    expect(shown()).toBe(saved)
    expect(shown()).toMatchObject(expected)
  })

  it.each(saves)('%s를 저장하는 사이에 새로고침하면 끝난 뒤 그 공고를 한 번 더 받는다', async (_name, start) => {
    await state().open()
    const finish = await start()
    await state().open()
    vi.mocked(getBoard).mockClear().mockResolvedValue(newA())

    await finish()
    await vi.waitFor(() => expect(shown()).toEqual(newA()))

    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')
  })

  it('새로고침한 뒤 펼치지 않은 공고의 저장이 끝나면 그 보드를 버리고 펼칠 때 받는다', async () => {
    await state().open()
    const slow = deferred<Applicant>()
    vi.mocked(createApplicant).mockReturnValue(slow.promise)
    const saving = state().addApplicant(input)
    await state().open()
    await state().togglePosting('B')

    slow.resolve(person(9))
    await saving

    expect(state().boards.A).toBeUndefined()
    await state().togglePosting('A')
    expect(shown()).toEqual(oldA())
  })

  it('저장이 끝난 뒤에 온 한꺼번에 받기는 옛 값일 수 있어 그 공고를 다시 받는다', async () => {
    await state().open()
    const slowSave = deferred<Applicant>()
    vi.mocked(updateApplicant).mockReturnValue(slowSave.promise)
    const saving = state().editApplicant(1, 'u1', {})
    const slowBoards = deferred<Board[]>()
    vi.mocked(getBoards).mockReturnValueOnce(slowBoards.promise)
    const opening = state().open()
    await vi.waitFor(() => expect(state().listState).toBe('ready'))
    slowSave.resolve(person(1))
    await saving
    vi.mocked(getBoard).mockResolvedValue(newA())

    slowBoards.resolve([oldA(), oldB()])
    await opening
    await vi.waitFor(() => expect(shown()).toEqual(newA()))
  })

  it.each(['A', 'B'])('403이면 %s를 펼쳐 두었어도 받아 둔 보드를 모두 지운다', async (expanded) => {
    const { slow, loading } = await reloading()
    if (expanded === 'A') state().changeMemo(1, '메모')
    else await state().togglePosting('B')
    vi.mocked(getBoard).mockClear()

    slow.reject(new ApiError(403, 'CODE', '권한이 없습니다'))
    await loading

    expect(rowA()).not.toHaveProperty('stage_counts')
    expect(state().boards.A).toBeUndefined()
    expect(state().memoDrafts).toEqual({})
    if (expanded === 'A') {
      expect(state().boards).toEqual({})
      expect(boardState()).toBe('forbidden')
      expect(selectBoardFailure(state())?.message).toBe('권한이 없습니다')
      expect(getBoard).not.toHaveBeenCalled()
    } else {
      // 펼쳐 둔 공고는 다시 받는다
      expect(getBoard).toHaveBeenCalledExactlyOnceWith('B')
      expect(shown()).toEqual(oldB())
    }
  })

  it('400이면 그 공고의 보드만 지우고 이유를 보여준다', async () => {
    const { slow, loading } = await reloading()

    slow.reject(new ApiError(400, 'CODE', '삭제된 공고입니다'))
    await loading

    expect(Object.keys(state().boards)).toEqual(['B'])
    expect(boardState()).toBe('error')
    expect(selectBoardFailure(state())?.message).toBe('삭제된 공고입니다')
  })

  it('그 밖의 실패면 보던 보드를 두고, 다음에 받으면 안내를 지운다', async () => {
    const { slow, loading } = await reloading()

    slow.reject(new Error('연결 끊김'))
    await loading

    expect(boardState()).toBe('ready')
    expect(shown()).toEqual(oldA())
    expect(selectBoardFailure(state())).not.toBeNull()

    await state().loadBoard()
    expect(selectBoardFailure(state())).toBeNull()
  })

  it.each([
    ['화면을 떠나면', () => state().leave()],
    ['로그아웃하면', () => useAuthStore.setState({ status: 'loggedOut' })],
  ])('%s 보드를 모두 지우고 늦게 온 응답도 담지 않는다', async (_name, leave) => {
    useAuthStore.setState({ status: 'loggedIn' })
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem, getItem: () => null, removeItem: () => {} })
    vi.stubGlobal('sessionStorage', { setItem, getItem: () => null, removeItem: () => {} })
    const { slow, loading } = await reloading()
    const slowBoards = deferred<Board[]>()
    vi.mocked(getBoards).mockReturnValueOnce(slowBoards.promise)
    const opening = state().open()
    await vi.waitFor(() => expect(state().listState).toBe('ready'))

    leave()
    slow.resolve(newA())
    slowBoards.resolve([oldA(), oldB()])
    await Promise.all([loading, opening])

    expect(state().boards).toEqual({})
    expect(setItem).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  /** A를 펼친 채 1번을 옮기기 시작한다. */
  async function movingFirst() {
    await state().open()
    const slow = deferred<Applicant>()
    vi.mocked(moveStage).mockReturnValue(slow.promise)
    const moving = state().moveApplicant(1, 'ONBOARDING')
    return { slow, moving }
  }
  const stageOfFirst = () => shown()?.applicants.find((item) => item.applicant_id === 1)?.stage
  const moved = () => person(1, { stage: 'ONBOARDING' })

  it('저장 중에 화면을 떠났다 돌아오면, 메모를 적고 있어도 성공한 결과가 보인다', async () => {
    const { slow, moving } = await movingFirst()
    state().leave()
    await state().open()
    state().changeMemo(1, '메모')

    slow.resolve(moved())
    await moving

    expect(stageOfFirst()).toBe('ONBOARDING')
    expect(rowA().stage_counts).toMatchObject({ DOCUMENT: 0, ONBOARDING: 1 })
  })

  it('저장 중에 화면을 떠났다 돌아온 뒤 실패하면 공고 줄의 인원 수를 되돌린다', async () => {
    const { slow, moving } = await movingFirst()
    state().leave()
    await state().open()
    expect(rowA().stage_counts).toMatchObject({ DOCUMENT: 0, ONBOARDING: 1 })

    slow.reject(new ApiError(500, 'CODE', '실패'))
    await moving

    expect(stageOfFirst()).toBe('DOCUMENT')
    expect(rowA().stage_counts).toMatchObject({ DOCUMENT: 1, ONBOARDING: 0 })
  })

  it('새로고침한 뒤 저장이 실패해도 그 공고를 한 번 더 받는다', async () => {
    const { slow, moving } = await movingFirst()
    await state().open()
    vi.mocked(getBoard).mockResolvedValue(newA())

    slow.reject(new ApiError(500, 'CODE', '실패'))
    await moving

    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')
    expect(shown()).toEqual(newA())
  })

  it('저장 두 개가 겹치며 새로고침하면, 모두 끝난 뒤 한 번만 받아 먼저 끝난 결과가 빠지지 않는다', async () => {
    const { slow, moving } = await movingFirst()
    const second = deferred<Applicant>()
    vi.mocked(createApplicant).mockReturnValue(second.promise)
    const adding = state().addApplicant(input)
    const slowBoards = deferred<Board[]>()
    vi.mocked(getBoards).mockReturnValueOnce(slowBoards.promise)
    const opening = state().open()
    await vi.waitFor(() => expect(state().listState).toBe('ready'))

    // 보드가 오기 전에 끝난 저장은 넣을 곳이 없다
    slow.resolve(moved())
    await moving
    slowBoards.resolve([oldA(), oldB()])
    await opening
    expect(getBoard).not.toHaveBeenCalled()
    const latest = board('A', moved(), person(9))
    vi.mocked(getBoard).mockResolvedValue(latest)

    second.resolve(person(9))
    await adding

    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')
    expect(shown()).toEqual(latest)
  })

  it('로그아웃한 뒤에 끝난 저장은 다음 사람의 보드에 넣지 않는다', async () => {
    const { slow, moving } = await movingFirst()
    state().reset()
    await state().open()
    const before = shown()

    slow.resolve(moved())
    await moving

    expect(shown()).toBe(before)
    expect(getBoard).not.toHaveBeenCalled()
  })
})
