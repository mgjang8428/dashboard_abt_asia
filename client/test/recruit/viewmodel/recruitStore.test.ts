import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { useAuthStore } from '../../../src/auth/viewmodel/authStore.ts'
import { getBoard, getPostings, type Board, type PostingListItem } from '../../../src/recruit/model/postingApi.ts'
import { useRecruitStore } from '../../../src/recruit/viewmodel/recruitStore.ts'

vi.mock('../../../src/recruit/model/postingApi.ts')

const posting = (posting_id: string, can_view_applicants = true): PostingListItem => ({
  posting_id,
  title: `공고 ${posting_id}`,
  status: '진행',
  link: null,
  can_view_applicants,
})

const board = (posting_id: string): Board => ({
  posting: posting(posting_id),
  interviewers: [],
  applicants: [],
})

/** 원하는 때에 응답하는 요청. */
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

describe('recruitStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getPostings).mockResolvedValue([posting('A'), posting('B'), posting('C', false)])
    vi.mocked(getBoard).mockImplementation(async (postingId) => board(postingId))
    state().reset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('화면을 열기 전에는 부르지 않는다', () => {
    expect(getPostings).not.toHaveBeenCalled()
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('보드를 볼 수 있는 첫 공고를 자동으로 연다', async () => {
    await state().open()

    expect(getBoard).toHaveBeenCalledExactlyOnceWith('A')
    expect(state()).toMatchObject({ listState: 'ready', boardState: 'ready', postingId: 'A', board: board('A') })
  })

  it('볼 수 있는 공고가 없으면 보드를 부르지 않는다', async () => {
    vi.mocked(getPostings).mockResolvedValue([posting('C', false)])

    await state().open()

    expect(state()).toMatchObject({ listState: 'ready', postingId: null, boardState: 'idle' })
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('볼 수 없는 공고를 고르면 보드를 부르지 않고, 보던 지원자 정보를 지운다', async () => {
    await state().open()

    await state().selectPosting('C')

    expect(getBoard).toHaveBeenCalledTimes(1)
    expect(state()).toMatchObject({ postingId: 'C', boardState: 'idle', board: null })
  })

  it('같은 카드를 다시 고르면 닫고, 공고를 바꾸면 선택을 지운다', async () => {
    await state().open()
    state().toggleApplicant(1)
    state().toggleApplicant(1)
    expect(state().selectedId).toBeNull()

    state().toggleApplicant(1)
    await state().selectPosting('B')

    expect(state()).toMatchObject({ selectedId: null, board: board('B') })
  })

  it.each(['성공', '실패'])('공고를 바꾼 뒤 늦게 온 이전 공고의 응답은 %s해도 버린다', async (result) => {
    await state().open()
    const slow = deferred<Board>()
    vi.mocked(getBoard).mockReturnValueOnce(slow.promise)

    const first = state().loadBoard()
    await state().selectPosting('B')
    if (result === '성공') slow.resolve(board('A'))
    else slow.reject(new ApiError(403, 'CODE', '이전 거부'))
    await first

    expect(state()).toMatchObject({ postingId: 'B', boardState: 'ready', boardError: null, board: board('B') })
  })

  it('보드가 403이면 보던 지원자 정보를 지우고 서버의 안내를 남긴다', async () => {
    await state().open()
    state().toggleApplicant(1)
    vi.mocked(getBoard).mockRejectedValueOnce(new ApiError(403, 'CODE', '지원자를 볼 권한이 없습니다'))

    await state().loadBoard()

    expect(state()).toMatchObject({
      boardState: 'forbidden',
      boardError: '지원자를 볼 권한이 없습니다',
      board: null,
      selectedId: null,
    })
  })

  it('보드를 불러오지 못하면 이유를 남기고, 다시 시도할 수 있다', async () => {
    vi.mocked(getBoard).mockRejectedValueOnce(new Error('연결 끊김'))

    await state().open()
    expect(state()).toMatchObject({ boardState: 'error', boardError: '지원자를 불러오지 못했습니다' })

    await state().loadBoard()
    expect(state()).toMatchObject({ boardState: 'ready', boardError: null, board: board('A') })
  })

  it('공고 목록을 불러오지 못하면 이유를 남기고, 다시 시도할 수 있다', async () => {
    vi.mocked(getPostings).mockRejectedValueOnce(new ApiError(500, 'CODE', '서버 오류'))

    await state().open()
    expect(state()).toMatchObject({ listState: 'error', listError: '서버 오류' })
    expect(getBoard).not.toHaveBeenCalled()

    await state().open()
    expect(state()).toMatchObject({ listState: 'ready', listError: null, boardState: 'ready' })
  })

  it('화면을 떠나면 지원자 정보를 지우고, 다시 열면 고른 공고 그대로 다시 부른다', async () => {
    await state().open()
    await state().selectPosting('B')
    state().toggleApplicant(1)

    state().leave()
    expect(state()).toMatchObject({ postingId: 'B', board: null, selectedId: null, postings: [] })

    await state().open()

    expect(getPostings).toHaveBeenCalledTimes(2)
    expect(getBoard).toHaveBeenLastCalledWith('B')
    expect(getBoard).toHaveBeenCalledTimes(3)
    expect(state()).toMatchObject({ postingId: 'B', board: board('B') })
  })

  it('화면을 떠난 뒤 늦게 온 응답은 담지 않는다', async () => {
    const slowList = deferred<PostingListItem[]>()
    vi.mocked(getPostings).mockReturnValueOnce(slowList.promise)
    const opening = state().open()
    state().leave()
    slowList.resolve([posting('A')])
    await opening
    expect(state().postings).toEqual([])
    expect(getBoard).not.toHaveBeenCalled()

    const slowBoard = deferred<Board>()
    vi.mocked(getBoard).mockReturnValueOnce(slowBoard.promise)
    const loading = state().open()
    await vi.waitFor(() => expect(getBoard).toHaveBeenCalled())
    state().leave()
    slowBoard.resolve(board('A'))
    await loading
    expect(state().board).toBeNull()
  })

  it('고른 공고가 목록에서 사라졌으면 볼 수 있는 첫 공고를 연다', async () => {
    await state().open()
    await state().selectPosting('B')
    state().leave()
    vi.mocked(getPostings).mockResolvedValue([posting('D'), posting('A'), posting('C', false)])

    await state().open()

    expect(state()).toMatchObject({ postingId: 'D', board: board('D') })
  })

  it.each(['loggedOut', 'checking'] as const)('로그인 상태가 %s가 되면 고른 공고까지 지운다', async (status) => {
    useAuthStore.setState({ status: 'loggedIn' })
    await state().open()
    state().toggleApplicant(1)

    useAuthStore.setState({ status })

    expect(state()).toMatchObject({ postingId: null, board: null, selectedId: null, postings: [] })
  })
})
