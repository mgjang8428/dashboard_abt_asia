import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { useAuthStore } from '../../../src/store/auth/authStore.ts'
import {
  createApplicant,
  deleteApplicant,
  moveStage,
  recommendApplicant,
  updateApplicant,
  updateMemo,
  type NewApplicant,
} from '../../../src/model/recruit/applicantApi.ts'
import { cancelInvitation, createInvitation, type InvitationList, type InviteResult } from '../../../src/model/recruit/invitationApi.ts'
import { getBoard, getBoards, getPostingBody, getPostings, savePostingBody, type Applicant, type Board, type PostingListItem } from '../../../src/model/recruit/postingApi.ts'
import { selectBoard, selectBoardFailure, selectBoardState } from '../../../src/store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../src/store/recruit/recruitStore.ts'

vi.mock('../../../src/model/recruit/postingApi.ts')
vi.mock('../../../src/model/recruit/applicantApi.ts')
vi.mock('../../../src/model/recruit/invitationApi.ts')

const posting = (posting_id: string, can_view_applicants = true): PostingListItem => ({
  posting_id,
  title: `공고 ${posting_id}`,
  status: '진행',
  link: null,
  job: '',
  can_view_applicants,
})

const board = (posting_id: string): Board => ({
  posting: posting(posting_id),
  interviewer_count: 0,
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
const shown = () => selectBoard(state())
const boardState = () => selectBoardState(state())
const boardError = () => selectBoardFailure(state())?.message

describe('recruitStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getPostings).mockResolvedValue([posting('A'), posting('B'), posting('C', false)])
    vi.mocked(getBoard).mockImplementation(async (postingId) => board(postingId))
    vi.mocked(getPostingBody).mockImplementation(async (postingId) => `<p>${postingId}</p>`)
    // 한꺼번에 받은 것이 없으면 펼친 공고만 따로 받는다
    vi.mocked(getBoards).mockResolvedValue([])
    state().reset()
    // 대부분의 테스트는 A를 펼쳐 둔 채 연다
    useRecruitStore.setState({ expandedId: 'A' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('화면을 열기 전에는 부르지 않는다', () => {
    expect(getPostings).not.toHaveBeenCalled()
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('처음 열면 볼 수 있는 공고가 있어도 모두 접어 둔다', async () => {
    state().reset()

    await state().open()

    expect(state()).toMatchObject({ listState: 'ready', expandedId: null })
    expect(boardState()).toBe('idle')
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('볼 수 없는 공고를 펼치면 보드를 부르지 않고, 보던 지원자 정보를 지운다', async () => {
    await state().open()

    await state().togglePosting('C')

    expect(getBoard).toHaveBeenCalledTimes(1)
    expect(state().expandedId).toBe('C')
    expect(boardState()).toBe('idle')
    expect(shown()).toBeNull()
  })

  it('볼 수 없는 공고를 펼치면 보드 없이 본문을 바로 불러오고, 다시 누르면 지운다', async () => {
    vi.mocked(getPostings).mockResolvedValue([posting('C', false)])
    await state().open()
    expect(getPostingBody).not.toHaveBeenCalled()

    await state().togglePosting('C')
    expect(state()).toMatchObject({ expandedId: 'C', bodyState: 'ready', bodyHtml: '<p>C</p>' })

    await state().togglePosting('C')
    expect(state()).toMatchObject({ expandedId: null, bodyState: 'idle', bodyHtml: null })
    expect(getBoard).not.toHaveBeenCalled()
  })

  it('볼 수 없는 공고만 있어도 펼친 공고는 새로고침 뒤에 그대로이고 본문을 다시 불러온다', async () => {
    vi.mocked(getPostings).mockResolvedValue([posting('C', false), posting('D', false)])
    await state().open()
    await state().togglePosting('D')

    await state().open()

    expect(state()).toMatchObject({ expandedId: 'D', bodyHtml: '<p>D</p>' })
    expect(getPostingBody).toHaveBeenCalledTimes(2)
  })

  it('볼 수 있는 공고의 본문은 열 때만 불러오고, 닫으면 지운다', async () => {
    await state().open()
    expect(getPostingBody).not.toHaveBeenCalled()

    await state().openBody()
    expect(state()).toMatchObject({ bodyOpen: true, bodyState: 'ready', bodyHtml: '<p>A</p>' })
    expect(boardState()).toBe('ready')

    state().closeBody()
    expect(state()).toMatchObject({ bodyOpen: false, bodyState: 'idle', bodyHtml: null })
    expect(getPostingBody).toHaveBeenCalledExactlyOnceWith('A')
  })

  it('새로고침하면 열려 있는 본문을 다시 불러오고, 다른 공고를 펼치면 닫힌 채로 시작한다', async () => {
    await state().open()
    await state().openBody()

    await state().open()
    expect(getPostingBody).toHaveBeenCalledTimes(2)
    expect(state()).toMatchObject({ bodyOpen: true, bodyHtml: '<p>A</p>' })

    await state().togglePosting('B')
    expect(state()).toMatchObject({ bodyOpen: false, bodyHtml: null })
    expect(getPostingBody).toHaveBeenCalledTimes(2)
  })

  it('화면을 떠나면 본문을 지우고 닫는다', async () => {
    await state().open()
    await state().openBody()

    state().leave()

    expect(state()).toMatchObject({ bodyOpen: false, bodyState: 'idle', bodyHtml: null })
  })

  it.each(['성공', '실패'])('다른 공고로 바꾼 뒤 늦게 온 이전 본문은 %s해도 버린다', async (result) => {
    vi.mocked(getPostings).mockResolvedValue([posting('C', false), posting('D', false)])
    await state().open()
    const slow = deferred<string>()
    vi.mocked(getPostingBody).mockReturnValueOnce(slow.promise)

    const first = state().togglePosting('C')
    await state().togglePosting('D')
    if (result === '성공') slow.resolve('<p>이전</p>')
    else slow.reject(new ApiError(403, 'CODE', '이전 거부'))
    await first

    expect(state()).toMatchObject({ expandedId: 'D', bodyState: 'ready', bodyError: null, bodyHtml: '<p>D</p>' })
  })

  it('본문을 불러오지 못하면 이유를 남기고, 다시 시도할 수 있다', async () => {
    vi.mocked(getPostingBody).mockRejectedValueOnce(new ApiError(403, 'CODE', '공고를 볼 권한이 없습니다'))
    await state().open()

    await state().openBody()
    expect(state()).toMatchObject({ bodyState: 'error', bodyError: '공고를 볼 권한이 없습니다', bodyHtml: null })

    await state().loadBody()
    expect(state()).toMatchObject({ bodyState: 'ready', bodyError: null, bodyHtml: '<p>A</p>' })
  })

  describe('공고 본문 수정', () => {
    const rejected = new ApiError(400, 'CODE', 'server가 준 이유')

    /** A의 창을 열고 수정 화면에서 내용을 고친 상태. */
    async function edit(draft = '<p>고친 내용</p>') {
      await state().open()
      await state().openBody()
      state().startEdit()
      state().changeDraft(draft)
    }

    it('저장하면 처음 본문과 함께 보내고, 보기 화면에 응답의 본문을 보여준다', async () => {
      vi.mocked(savePostingBody).mockResolvedValue('<p>저장된 값</p>')
      await edit('  <p>고친 내용</p>  \n')

      await state().saveBody()

      expect(savePostingBody).toHaveBeenCalledExactlyOnceWith('A', '  <p>고친 내용</p>  \n', '<p>A</p>')
      expect(state()).toMatchObject({ bodyOpen: true, editDraft: null, savingBody: false, bodyHtml: '<p>저장된 값</p>' })
    })

    it('저장하는 동안에는 닫지 않고 두 번 보내지 않는다', async () => {
      const slow = deferred<string>()
      vi.mocked(savePostingBody).mockReturnValue(slow.promise)
      await edit()

      const saving = state().saveBody()
      await state().saveBody()
      state().requestCloseBody()

      expect(state()).toMatchObject({ bodyOpen: true, savingBody: true, asking: null })
      expect(savePostingBody).toHaveBeenCalledOnce()
      slow.resolve('<p/>')
      await saving
    })

    it('45,000자를 넘으면 보내지 않는다', async () => {
      await edit('a'.repeat(45001))

      await state().saveBody()

      expect(savePostingBody).not.toHaveBeenCalled()
    })

    it('고친 것이 있을 때만 닫기를 한 번 더 확인하고, 계속 수정하면 내용이 남는다', async () => {
      await edit()

      state().requestCloseBody()
      expect(state()).toMatchObject({ bodyOpen: true, asking: 'unsaved' })
      state().keepEditing()
      expect(state()).toMatchObject({ asking: null, editDraft: '<p>고친 내용</p>' })

      state().closeBody()
      expect(state()).toMatchObject({ bodyOpen: false, editDraft: null, bodyHtml: null })
    })

    it.each(['<p>A</p>', ' <p>A</p>\r\n'])('고친 것이 없으면 바로 닫는다 (%j)', async (draft) => {
      await edit(draft)

      state().requestCloseBody()

      expect(state()).toMatchObject({ bodyOpen: false, asking: null, editDraft: null })
    })

    it.each([
      ['400이고 다시 읽은 본문이 같으면', rejected, '<p>A</p>', 'server가 준 이유'],
      ['403이면', new ApiError(403, 'CODE', '권한이 없습니다'), '<p>다름</p>', '권한이 없습니다'],
      ['통신에 실패하면', new Error('끊김'), '<p>다름</p>', '저장하지 못했습니다. 다시 시도해 주세요'],
    ])('저장이 %s 이유를 보여주고 입력한 내용을 남긴다', async (_name, error, latest, message) => {
      vi.mocked(savePostingBody).mockRejectedValue(error)
      await edit()
      vi.mocked(getPostingBody).mockResolvedValue(latest)

      await state().saveBody()

      expect(state()).toMatchObject({ saveError: message, asking: null, savingBody: false, editDraft: '<p>고친 내용</p>' })
    })

    it('400이고 본문을 다시 읽지 못해도 server의 이유를 보여준다', async () => {
      vi.mocked(savePostingBody).mockRejectedValue(rejected)
      await edit()
      vi.mocked(getPostingBody).mockRejectedValue(new Error('끊김'))

      await state().saveBody()

      expect(state()).toMatchObject({ saveError: 'server가 준 이유', asking: null, editDraft: '<p>고친 내용</p>' })
    })

    it('400이고 다시 읽은 본문이 다르면 겹쳤다고 묻고, 최신 내용 보기는 그 본문을 보여준다', async () => {
      vi.mocked(savePostingBody).mockRejectedValue(rejected)
      await edit()
      vi.mocked(getPostingBody).mockResolvedValue('<p>최신</p>')

      await state().saveBody()
      expect(state()).toMatchObject({ asking: 'conflict', saveError: null, editDraft: '<p>고친 내용</p>' })

      state().keepEditing()
      expect(state()).toMatchObject({ asking: null, editDraft: '<p>고친 내용</p>' })

      await state().saveBody()
      state().showLatestBody()
      expect(state()).toMatchObject({ bodyOpen: true, asking: null, editDraft: null, bodyHtml: '<p>최신</p>' })
    })

    /** 첫 저장은 응답을 못 받고, 더 고친 두 번째 저장은 400이며 시트에는 latest가 있다. */
    async function saveAfterLost(lost: unknown, latest: string) {
      vi.mocked(savePostingBody).mockRejectedValueOnce(lost).mockRejectedValueOnce(rejected)
      await edit('<p>첫 저장</p>')
      await state().saveBody()
      state().changeDraft('<p>더 고침</p>')
      vi.mocked(getPostingBody).mockResolvedValue(latest)
      vi.mocked(savePostingBody).mockResolvedValueOnce('<p>더 고침</p>')
      await state().saveBody()
    }

    it.each([
      ['통신 실패', new Error('끊김')],
      ['500', new ApiError(500, 'CODE', '서버 에러')],
    ])('%s 뒤에 내가 저장한 것이 있으면 거기서 이어 한 번 더 저장한다', async (_name, lost) => {
      await saveAfterLost(lost, '<p>첫 저장</p>')

      expect(savePostingBody).toHaveBeenCalledTimes(3)
      expect(savePostingBody).toHaveBeenLastCalledWith('A', '<p>더 고침</p>', '<p>첫 저장</p>')
      expect(state()).toMatchObject({ asking: null, editDraft: null, bodyHtml: '<p>더 고침</p>' })
    })

    it('결과를 모르는 저장 뒤라도 다른 사람이 바꿨으면 겹쳤다고 묻는다', async () => {
      await saveAfterLost(new Error('끊김'), '<p>남의 것</p>')

      expect(savePostingBody).toHaveBeenCalledTimes(2)
      expect(state()).toMatchObject({ asking: 'conflict', editDraft: '<p>더 고침</p>' })
    })

    it('한 번 더 저장해도 400이면 다시 시도하지 않는다', async () => {
      vi.mocked(savePostingBody).mockRejectedValueOnce(new Error('끊김')).mockRejectedValue(rejected)
      await edit('<p>첫 저장</p>')
      await state().saveBody()
      state().changeDraft('<p>더 고침</p>')
      vi.mocked(getPostingBody).mockResolvedValue('<p>첫 저장</p>')

      await state().saveBody()

      expect(savePostingBody).toHaveBeenCalledTimes(3)
      expect(state()).toMatchObject({ saveError: 'server가 준 이유', savingBody: false })
    })

    it('수정 화면을 새로 열거나 닫으면 기억을 지운다', async () => {
      vi.mocked(savePostingBody).mockRejectedValue(new Error('끊김'))
      await edit()
      await state().saveBody()
      state().startEdit()
      expect(state().unconfirmedBodies).toEqual([])

      state().changeDraft('<p>다시</p>')
      await state().saveBody()
      state().closeBody()
      expect(state().unconfirmedBodies).toEqual([])
    })

    it('화면을 떠난 뒤에 온 저장 응답은 버린다', async () => {
      const slow = deferred<string>()
      vi.mocked(savePostingBody).mockReturnValue(slow.promise)
      await edit()

      const saving = state().saveBody()
      state().leave()
      slow.resolve('<p>늦음</p>')
      await saving

      expect(state()).toMatchObject({ bodyOpen: false, bodyHtml: null, editDraft: null, savingBody: false })
    })
  })

  describe('공고 수정 창의 줄 맞추기', () => {
    const saved = '<ul><li>a</li></ul>'
    const formatted = '<ul>\n  <li>a</li>\n</ul>'

    async function edit(bodyHtml = saved) {
      vi.mocked(getPostingBody).mockResolvedValue(bodyHtml)
      await state().open()
      await state().openBody()
      state().startEdit()
    }

    it('한 줄 본문은 정리해 보여주고 원래 본문은 그대로 둔다', async () => {
      await edit()

      expect(state()).toMatchObject({ editDraft: formatted, editOriginal: saved, bodyHtml: saved })
    })

    it.each([formatted, saved])('고치지 않은 %j는 묻지 않고 닫고 저장하지 않는다', async (draft) => {
      await edit()
      state().changeDraft(draft)

      state().requestCloseBody()

      expect(state()).toMatchObject({ bodyOpen: false, asking: null, editDraft: null })
      expect(savePostingBody).not.toHaveBeenCalled()
    })

    it('고치면 닫기 전에 묻는다', async () => {
      await edit()
      state().changeDraft(formatted.replace('a', 'b'))

      state().requestCloseBody()

      expect(state()).toMatchObject({ bodyOpen: true, asking: 'unsaved' })
    })

    it('보이는 글을 저장하고 원래 본문은 정리 전 값으로 보낸다', async () => {
      vi.mocked(savePostingBody).mockResolvedValue(formatted)
      await edit()

      await state().saveBody()

      expect(savePostingBody).toHaveBeenCalledWith('A', formatted, saved)
    })

    it('정리하면 45,000자를 넘는 본문은 그대로 보여준다', async () => {
      const long = `<ul><li>${'가'.repeat(45000 - saved.length + 1)}</li></ul>`

      await edit(long)

      expect(state()).toMatchObject({ editDraft: long, editOriginal: long })
    })
  })

  describe('지원자 옮기기', () => {
    const counts = { DOCUMENT: 2, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 }
    const person = (applicant_id: number, fields: Partial<Applicant> = {}): Applicant => ({
      applicant_id,
      name: `지원자${applicant_id}`,
      stage: 'DOCUMENT',
      interview_round: 1,
      applied_on: `2026-12-0${applicant_id}`,
      career_summary: '',
      portfolio_link: null,
      resume_link: null,
      days_in_stage: 5,
      is_overdue: true,
      updated_at: `u${applicant_id}`,
      ...fields,
    })
    const saved = (applicant_id: number, stage: Applicant['stage']) =>
      person(applicant_id, { stage, days_in_stage: 0, is_overdue: false, updated_at: 'new' })
    const people = () => [person(1), person(2)]
    const row = () => state().postings[0]
    const rowOf = (DOCUMENT: number, INTERVIEW_REQUEST: number, overdue_count: number) => ({
      stage_counts: { ...counts, DOCUMENT, INTERVIEW_REQUEST },
      overdue_count,
    })
    const stages = () => shown()?.applicants.map(({ applicant_id, stage }) => `${applicant_id}:${stage}`)

    beforeEach(() => {
      vi.mocked(getPostings).mockImplementation(async () =>
        ['A', 'B'].map((id) => ({ ...posting(id), stage_counts: counts, overdue_count: 2 })),
      )
      vi.mocked(getBoard).mockImplementation(async (id) => ({ ...board(id), applicants: id === 'A' ? people() : [] }))
    })

    it('응답 전에 옮겨 세고, 응답의 값으로 바꾼다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValueOnce(slow.promise)

      const moving = state().moveApplicant(1, 'INTERVIEW_REQUEST')
      expect(moveStage).toHaveBeenCalledExactlyOnceWith({
        applicant_id: 1,
        updated_at: 'u1',
        stage: 'INTERVIEW_REQUEST',
      })
      expect(state().pendingMoves).toEqual({ 1: 'INTERVIEW_REQUEST' })
      expect(row()).toMatchObject(rowOf(1, 1, 1))
      slow.resolve(saved(1, 'INTERVIEW_REQUEST'))
      await moving

      expect(state().pendingMoves).toEqual({})
      expect(shown()?.applicants).toContainEqual(saved(1, 'INTERVIEW_REQUEST'))
      expect(row()).toMatchObject(rowOf(1, 1, 1))
    })

    it('실패하면 원래 칸과 순서, 수로 돌리고 이유를 남긴다', async () => {
      await state().open()
      vi.mocked(moveStage).mockRejectedValueOnce(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))

      await state().moveApplicant(1, 'INTERVIEW_REQUEST')

      expect(state()).toMatchObject({ pendingMoves: {}, moveError: '지원자1: 다른 사람이 먼저 바꿨습니다' })
      expect(shown()?.applicants).toEqual(people())
      expect(row()).toMatchObject(rowOf(2, 0, 2))
    })

    it('같은 단계와 저장 중인 지원자는 요청하지 않는다', async () => {
      await state().open()
      vi.mocked(moveStage).mockReturnValue(deferred<Applicant>().promise)

      await state().moveApplicant(1, 'DOCUMENT')
      void state().moveApplicant(1, 'ONBOARDING')
      await state().moveApplicant(1, 'INTERVIEW_DONE')

      expect(moveStage).toHaveBeenCalledTimes(1)
    })

    it('불합격으로 옮기면 REJECTED로 저장하고 공고 줄의 수에서만 빠진다', async () => {
      await state().open()
      vi.mocked(moveStage).mockResolvedValueOnce(saved(1, 'REJECTED'))

      await state().moveApplicant(1, 'REJECTED')

      expect(moveStage).toHaveBeenCalledExactlyOnceWith({ applicant_id: 1, updated_at: 'u1', stage: 'REJECTED' })
      expect(row()).toMatchObject(rowOf(1, 0, 1))
    })

    it.each([
      ['먼저 옮긴 것', 0],
      ['나중에 옮긴 것', 1],
    ])('잇달아 옮긴 뒤 %s만 실패해도 다른 이동은 남는다', async (_name, failed) => {
      await state().open()
      const slow = [deferred<Applicant>(), deferred<Applicant>()]
      vi.mocked(moveStage).mockReturnValueOnce(slow[0].promise).mockReturnValueOnce(slow[1].promise)

      const moving = [
        state().moveApplicant(1, 'INTERVIEW_REQUEST'),
        state().moveApplicant(2, 'INTERVIEW_REQUEST'),
      ]
      expect(row()).toMatchObject(rowOf(0, 2, 0))
      slow[failed].reject(new ApiError(500, 'CODE', '실패'))
      await moving[failed]
      expect(row()).toMatchObject(rowOf(1, 1, 1))
      expect(state().pendingMoves).toEqual({ [2 - failed]: 'INTERVIEW_REQUEST' })
      const other = 1 - failed
      slow[other].resolve(saved(other + 1, 'INTERVIEW_REQUEST'))
      await moving[other]

      expect(stages()?.sort()).toEqual(
        [`${failed + 1}:DOCUMENT`, `${other + 1}:INTERVIEW_REQUEST`].sort(),
      )
      expect(row()).toMatchObject(rowOf(1, 1, 1))
    })

    it.each(['성공', '실패'])('다른 공고를 펼친 뒤 늦게 %s해도 새 보드와 이유에 섞이지 않는다', async (result) => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValueOnce(slow.promise)

      const moving = state().moveApplicant(1, 'INTERVIEW_REQUEST')
      await state().togglePosting('B')
      if (result === '성공') slow.resolve(saved(1, 'INTERVIEW_REQUEST'))
      else slow.reject(new ApiError(500, 'CODE', '실패'))
      await moving

      expect(state()).toMatchObject({ expandedId: 'B', moveError: null, pendingMoves: {} })
      expect(shown()?.applicants).toEqual([])
      expect(row()).toMatchObject(result === '성공' ? rowOf(1, 1, 1) : rowOf(2, 0, 2))
    })

    it('새로고침한 뒤 늦게 성공하면 결과를 넣지 않고 보드를 다시 받아 맞춘다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValueOnce(slow.promise)

      const moving = state().moveApplicant(1, 'INTERVIEW_REQUEST')
      await state().open()
      expect(state().pendingMoves).toEqual({ 1: 'INTERVIEW_REQUEST' })
      vi.mocked(getBoard).mockResolvedValueOnce({
        ...board('A'),
        applicants: [saved(1, 'INTERVIEW_REQUEST'), person(2)],
      })
      slow.resolve(saved(1, 'INTERVIEW_REQUEST'))
      await moving

      expect(getBoard).toHaveBeenCalledTimes(3)
      expect(stages()).toEqual(['1:INTERVIEW_REQUEST', '2:DOCUMENT'])
      expect(row()).toMatchObject(rowOf(1, 1, 1))
    })

    it('새로고침한 뒤 늦게 실패하면 새로 받은 수를 고치지 않고 이유도 보이지 않는다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValueOnce(slow.promise)

      const moving = state().moveApplicant(1, 'INTERVIEW_REQUEST')
      await state().open()
      slow.reject(new ApiError(500, 'CODE', '실패'))
      await moving

      expect(state()).toMatchObject({ pendingMoves: {}, moveError: null })
      expect(row()).toMatchObject(rowOf(2, 0, 2))
    })

    it('로그아웃하면 저장 중인 이동도 지우고, 늦은 결과를 담지 않는다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValueOnce(slow.promise)

      const moving = state().moveApplicant(1, 'INTERVIEW_REQUEST')
      state().reset()
      slow.resolve(saved(1, 'INTERVIEW_REQUEST'))
      await moving

      expect(state()).toMatchObject({ pendingMoves: {}, boards: {}, postings: [] })
    })
  })

  describe('지원자 등록', () => {
    const counts = { DOCUMENT: 0, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 }
    const input = { posting_id: 'A', name: '지원자A' } as NewApplicant
    const added: Applicant = {
      applicant_id: 7,
      name: '지원자A',
      stage: 'DOCUMENT',
      interview_round: 1,
      applied_on: '2026-12-25',
      career_summary: '',
      portfolio_link: null,
      resume_link: null,
      days_in_stage: 0,
      is_overdue: false,
    }
    const documentCounts = () => state().postings.map((item) => item.stage_counts?.DOCUMENT)

    beforeEach(() => {
      vi.mocked(getPostings).mockResolvedValue(
        ['A', 'B'].map((id) => ({ ...posting(id), stage_counts: counts, overdue_count: 0 })),
      )
      vi.mocked(createApplicant).mockResolvedValue(added)
    })

    it('보드에 넣고 그 공고 줄의 수를 보드와 같게 고친다', async () => {
      await state().open()

      await state().addApplicant(input)

      expect(createApplicant).toHaveBeenCalledExactlyOnceWith(input)
      expect(shown()?.applicants).toEqual([added])
      expect(documentCounts()).toEqual([1, 0])
      expect(state().postings[0].overdue_count).toBe(0)
    })

    it('실패하면 에러를 던지고 보드와 수는 그대로다', async () => {
      await state().open()
      vi.mocked(createApplicant).mockRejectedValueOnce(new ApiError(400, 'CODE', '거부'))

      await expect(state().addApplicant(input)).rejects.toThrow('거부')

      expect(shown()?.applicants).toEqual([])
      expect(documentCounts()).toEqual([0, 0])
    })

    it('다른 공고를 펼친 뒤 늦게 온 결과는 새 보드에 넣지 않고 원래 줄의 수만 고친다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(createApplicant).mockReturnValueOnce(slow.promise)

      const saving = state().addApplicant(input)
      await state().togglePosting('B')
      slow.resolve(added)
      await saving

      expect(shown()).toEqual(board('B'))
      expect(documentCounts()).toEqual([1, 0])
    })

    it('화면을 떠난 뒤 늦게 온 결과는 담지 않는다', async () => {
      await state().open()
      const slow = deferred<Applicant>()
      vi.mocked(createApplicant).mockReturnValueOnce(slow.promise)

      const saving = state().addApplicant(input)
      state().leave()
      const before = state()
      slow.resolve(added)
      await saving

      expect(state()).toBe(before)
    })
  })

  it('다른 공고를 펼치면 먼저 것은 접히고 선택과 보드를 바꾼다', async () => {
    await state().open()
    state().toggleApplicant(1)
    state().toggleApplicant(1)
    expect(state().selectedId).toBeNull()

    state().toggleApplicant(1)
    const loading = state().togglePosting('B')
    expect(state()).toMatchObject({ expandedId: 'B', selectedId: null })
    expect(boardState()).toBe('loading')
    await loading

    expect(shown()).toEqual(board('B'))
  })

  it('펼친 공고를 다시 누르면 접고 선택과 보드를 지운다', async () => {
    await state().open()
    state().toggleApplicant(1)

    await state().togglePosting('A')

    expect(state()).toMatchObject({ expandedId: null, selectedId: null })
    expect(boardState()).toBe('idle')
    expect(getBoard).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['다른 공고를 펼친', 'B', '성공'],
    ['다른 공고를 펼친', 'B', '실패'],
    ['접은', 'A', '성공'],
    ['접은', 'A', '실패'],
  ])('%s 뒤 늦게 온 이전 응답은 화면의 보드와 선택을 바꾸지 않는다 (%s, %s)', async (_name, next, result) => {
    await state().open()
    const slow = deferred<Board>()
    vi.mocked(getBoard).mockReturnValueOnce(slow.promise)

    const first = state().loadBoard()
    await state().togglePosting(next)
    const before = shown()
    if (result === '성공') slow.resolve(board('A'))
    else slow.reject(new Error('연결 끊김'))
    await first

    expect(shown()).toBe(before)
    expect(state().expandedId).toBe(next === 'A' ? null : next)
  })

  it('보드가 403이면 보던 지원자 정보와 그 줄의 인원 수를 지우고 서버의 안내를 남긴다', async () => {
    const counts = { DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 }
    vi.mocked(getPostings).mockResolvedValue(
      ['A', 'B'].map((id) => ({ ...posting(id), stage_counts: counts, overdue_count: 1 })),
    )
    await state().open()
    state().toggleApplicant(1)
    vi.mocked(getBoard).mockRejectedValueOnce(new ApiError(403, 'CODE', '지원자를 볼 권한이 없습니다'))

    await state().loadBoard()

    expect(boardState()).toBe('forbidden')
    expect(boardError()).toBe('지원자를 볼 권한이 없습니다')
    expect(state()).toMatchObject({ boards: {}, selectedId: null })
    expect(state().postings[0]).not.toHaveProperty('stage_counts')
    expect(state().postings[0]).not.toHaveProperty('overdue_count')
    expect(state().postings[1]).toMatchObject({ stage_counts: counts, overdue_count: 1 })
  })

  it('보드를 불러오지 못하면 목록은 두고 이유를 남기며, 다시 시도할 수 있다', async () => {
    vi.mocked(getBoard).mockRejectedValueOnce(new Error('연결 끊김'))

    await state().open()
    expect(boardState()).toBe('error')
    expect(boardError()).toBe('지원자를 불러오지 못했습니다')
    expect(state().postings).toHaveLength(3)

    await state().loadBoard()
    expect(boardState()).toBe('ready')
    expect(state().boardFailures).toEqual({})
    expect(shown()).toEqual(board('A'))
  })

  it('공고 목록을 불러오지 못하면 이유를 남기고, 다시 시도할 수 있다', async () => {
    vi.mocked(getPostings).mockRejectedValueOnce(new ApiError(500, 'CODE', '서버 오류'))

    await state().open()
    expect(state()).toMatchObject({ listState: 'error', listError: '서버 오류' })
    expect(getBoard).not.toHaveBeenCalled()

    await state().open()
    expect(state()).toMatchObject({ listState: 'ready', listError: null })
    expect(boardState()).toBe('ready')
  })

  it.each([
    ['새로고침하면', () => {}],
    ['떠났다가 다시 열면', () => state().leave()],
  ])('%s 목록을 다시 부르고, 순서가 바뀌어도 펼친 공고가 그대로다', async (_name, leave) => {
    await state().open()
    await state().togglePosting('B')
    state().toggleApplicant(1)
    vi.mocked(getPostings).mockResolvedValue([posting('C', false), posting('A'), posting('B')])

    leave()
    await state().open()

    expect(getPostings).toHaveBeenCalledTimes(2)
    expect(getBoard).toHaveBeenCalledTimes(3)
    expect(getBoard).toHaveBeenLastCalledWith('B')
    expect(state()).toMatchObject({ expandedId: 'B', selectedId: null })
    expect(shown()).toEqual(board('B'))
  })

  it.each([
    ['새로고침하면', () => {}],
    ['떠났다가 돌아오면', () => state().leave()],
  ])('모두 접고 %s 접힌 채이고 보드를 부르지 않는다', async (_name, leave) => {
    await state().open()
    await state().togglePosting('A')

    leave()
    await state().open()

    expect(state()).toMatchObject({ listState: 'ready', expandedId: null })
    expect(boardState()).toBe('idle')
    expect(getBoard).toHaveBeenCalledTimes(1)
  })

  it('화면을 떠나면 받아 둔 공고 목록과 지원자 정보를 지운다', async () => {
    await state().open()
    state().toggleApplicant(1)

    state().leave()

    expect(state()).toMatchObject({ expandedId: 'A', postings: [], boards: {}, selectedId: null })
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
    expect(shown()).toBeNull()
  })

  it('펼친 공고가 목록에서 사라졌으면 모두 접는다', async () => {
    await state().open()
    await state().togglePosting('B')
    state().leave()
    vi.mocked(getPostings).mockResolvedValue([posting('C', false), posting('D'), posting('A')])

    await state().open()

    expect(state()).toMatchObject({ listState: 'ready', expandedId: null, bodyOpen: false })
    expect(shown()).toBeNull()
  })

  it.each(['loggedOut', 'checking'] as const)(
    '로그인 상태가 %s가 되면 펼친 상태까지 지워, 다음에는 모두 접혀 있다',
    async (status) => {
      useAuthStore.setState({ status: 'loggedIn' })
      await state().open()
      await state().togglePosting('B')

      useAuthStore.setState({ status })
      expect(state()).toMatchObject({ expandedId: null, boards: {}, selectedId: null, postings: [] })

      await state().open()
      expect(state().expandedId).toBeNull()
    },
  )

  describe('면접관 초대와 취소', () => {
    const invitation = (invitation_id: number, name: string) => ({
      invitation_id,
      name,
      email: `user${invitation_id}@example.com`,
    })
    const list = (...names: string[]) => ({ invitations: names.map((name, index) => invitation(index + 1, name)) })
    const invited = (...names: string[]): InviteResult => ({ result: 'INVITED', ...list(...names) })
    const applicant: Applicant = {
      applicant_id: 1,
      name: '지원자A',
      stage: 'INTERVIEW_DONE',
      interview_round: 1,
      applied_on: '2026-12-01',
      career_summary: '',
      portfolio_link: null,
      resume_link: null,
    }
    const adminBoard = (postingId: string, ...names: string[]): Board => ({
      ...board(postingId),
      ...list(...names),
      interviewer_count: names.length,
      applicants: [applicant],
    })
    const failure = new ApiError(400, 'X', '초대할 수 없는 사람입니다')
    const invite = () => state().inviteInterviewer('A', 'b@example.com')

    beforeEach(async () => {
      vi.mocked(getBoard).mockImplementation(async (postingId) => adminBoard(postingId, '면접관A'))
      await state().open()
    })

    it('초대와 취소 뒤 보드를 다시 부르지 않고 인원 수와 목록을 바꾼다', async () => {
      vi.mocked(createInvitation).mockResolvedValue(invited('면접관A', '면접관B'))
      vi.mocked(cancelInvitation).mockResolvedValue(list())
      state().toggleApplicant(1)

      await expect(invite()).resolves.toMatchObject({ result: 'INVITED' })
      expect(createInvitation).toHaveBeenCalledWith('A', 'b@example.com', undefined)
      expect(shown()).toMatchObject({ ...list('면접관A', '면접관B'), interviewer_count: 2 })

      await expect(state().cancelInterviewer('A', 1)).resolves.toBe(true)
      expect(cancelInvitation).toHaveBeenCalledWith(1)
      expect(shown()).toMatchObject({ ...list(), interviewer_count: 0 })
      expect(state()).toMatchObject({ selectedId: 1, savingInvitation: false })
      expect(getBoard).toHaveBeenCalledTimes(1)
    })

    it('확인이 필요한 응답은 보드를 바꾸지 않는다', async () => {
      vi.mocked(createInvitation).mockResolvedValue({ result: 'NOT_REGISTERED', is_company_email: true })
      const before = shown()

      await invite()

      expect(shown()).toBe(before)
    })

    it('실패하면 그대로 두고 에러를 던진다', async () => {
      vi.mocked(createInvitation).mockRejectedValue(failure)
      vi.mocked(cancelInvitation).mockRejectedValue(failure)

      await expect(invite()).rejects.toBe(failure)
      await expect(state().cancelInterviewer('A', 1)).rejects.toBe(failure)

      expect(shown()).toMatchObject(list('면접관A'))
      expect(state().savingInvitation).toBe(false)
    })

    it('저장하는 동안에는 다시 초대하거나 취소하지 않는다', async () => {
      const request = deferred<InviteResult>()
      vi.mocked(createInvitation).mockReturnValue(request.promise)
      const first = invite()

      await expect(invite()).resolves.toBeNull()
      await expect(state().cancelInterviewer('A', 1)).resolves.toBe(false)
      request.resolve(invited('면접관A', '면접관B'))
      await first

      expect(createInvitation).toHaveBeenCalledTimes(1)
      expect(cancelInvitation).not.toHaveBeenCalled()
    })

    it('다른 공고를 펼친 뒤에 온 결과는 화면을 바꾸지 않는다', async () => {
      const request = deferred<InvitationList>()
      vi.mocked(cancelInvitation).mockReturnValue(request.promise)
      const canceling = state().cancelInterviewer('A', 1)
      await state().togglePosting('B')

      request.resolve(list())
      await canceling

      expect(state()).toMatchObject({
        expandedId: 'B',
        boards: { A: { interviewer_count: 0 }, B: adminBoard('B', '면접관A') },
      })
    })

    it('다른 공고를 펼친 뒤에 온 초대 결과는 그 공고의 화면을 바꾸지 않는다', async () => {
      const request = deferred<InviteResult>()
      vi.mocked(createInvitation).mockReturnValue(request.promise)
      const inviting = invite()
      await state().togglePosting('B')

      request.resolve(invited('면접관A', '면접관B'))
      await inviting

      expect(state()).toMatchObject({
        expandedId: 'B',
        boards: { A: { interviewer_count: 2 }, B: adminBoard('B', '면접관A') },
      })
    })

    it('같은 공고를 다시 불러온 뒤에 온 결과는 면접관에 반영한다', async () => {
      const request = deferred<InviteResult>()
      vi.mocked(createInvitation).mockReturnValue(request.promise)
      const inviting = invite()
      await state().open()
      vi.mocked(getBoard).mockResolvedValue(adminBoard('A', '면접관A', '면접관B'))

      request.resolve(invited('면접관A', '면접관B'))
      await inviting

      expect(shown()?.interviewer_count).toBe(2)
    })

    it('보드를 받는 중에 저장이 끝나면 늦게 온 옛 값을 버린다', async () => {
      const save = deferred<InviteResult>()
      const old = deferred<Board>()
      vi.mocked(createInvitation).mockReturnValue(save.promise)
      const inviting = invite()
      vi.mocked(getBoard).mockReturnValueOnce(old.promise)
      const reloading = state().loadBoard()

      save.resolve(invited('면접관A', '면접관B'))
      await inviting
      old.resolve(adminBoard('A', '면접관A'))
      await reloading

      expect(shown()?.interviewer_count).toBe(2)
    })
  })

  describe('지난 지원자 추가', () => {
    const counts = { DOCUMENT: 0, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 }
    const added: Applicant = {
      applicant_id: 40,
      name: '지원자A',
      stage: 'DOCUMENT',
      interview_round: 0,
      applied_on: '2026-12-30',
      career_summary: '',
      portfolio_link: null,
      days_in_stage: 0,
      source_applicant_id: 12,
      updated_at: 'added',
    }

    beforeEach(async () => {
      vi.mocked(getPostings).mockResolvedValue(['A', 'B'].map((id) => ({ ...posting(id), stage_counts: counts })))
      await state().open()
    })

    it('저장하는 동안에는 한 번만 보내고, 성공하면 카드와 인원 수가 바뀐다', async () => {
      const slow = deferred<Applicant>()
      vi.mocked(recommendApplicant).mockReturnValue(slow.promise)

      const first = state().recommendApplicant(12, 'A')
      await state().recommendApplicant(12, 'A')
      expect(state().recommending).toBe(true)
      slow.resolve(added)
      await first

      expect(recommendApplicant).toHaveBeenCalledExactlyOnceWith({ applicant_id: 12, posting_id: 'A' })
      expect(state().recommending).toBe(false)
      expect(shown()?.applicants).toEqual([added])
      expect(state().postings[0].stage_counts?.DOCUMENT).toBe(1)
    })

    it('추가한 카드를 삭제하면 받은 수정시각을 보내고 카드와 인원 수가 준다', async () => {
      vi.mocked(recommendApplicant).mockResolvedValue(added)
      vi.mocked(deleteApplicant).mockResolvedValue()
      await state().recommendApplicant(12, 'A')

      await state().removeApplicant(40)

      expect(deleteApplicant).toHaveBeenCalledExactlyOnceWith(40, 'added')
      expect(shown()?.applicants).toEqual([])
      expect(state().postings[0].stage_counts?.DOCUMENT).toBe(0)
    })

    it('이전 기록을 열면 그 공고를 펼치고 지원자를 고르며 적던 메모를 버린다', async () => {
      vi.mocked(getBoard).mockImplementation(async (id) => ({
        ...board(id),
        applicants: id === 'B' ? [{ ...added, applicant_id: 12, stage: 'REJECTED' }] : [],
      }))
      state().changeMemo(1, '적던 메모')

      await state().showApplicant('B', 12)

      expect(state()).toMatchObject({ expandedId: 'B', selectedId: 12, memoDrafts: {} })
    })

    it('실패하면 에러를 던지고 잠금을 푼다', async () => {
      vi.mocked(recommendApplicant).mockRejectedValue(new ApiError(400, 'CODE', '이미 이 공고에 있는 지원자입니다'))

      await expect(state().recommendApplicant(12, 'A')).rejects.toThrow('이미 이 공고에')

      expect(state().recommending).toBe(false)
      expect(shown()?.applicants).toEqual([])
    })

    it('모든 보드를 받아 두었으면 다시 받지 않고, 없는 것이 있으면 한 번 더 받는다', async () => {
      // 화면을 열 때의 한꺼번에 받기는 빈 목록이었다
      vi.mocked(getBoards).mockClear().mockResolvedValue([board('A'), board('B')])

      await state().loadAllBoards()
      await state().loadAllBoards()

      expect(getBoards).toHaveBeenCalledTimes(1)
      expect(Object.keys(state().boards).sort()).toEqual(['A', 'B'])
    })

    it('모든 보드를 받지 못하면 에러를 던진다', async () => {
      vi.mocked(getBoards).mockRejectedValue(new ApiError(500, 'CODE', '서버 오류'))

      await expect(state().loadAllBoards()).rejects.toThrow('서버 오류')
    })
  })

  describe('정보 수정과 메모', () => {
    const applicant: Applicant = {
      applicant_id: 1,
      name: '지원자A',
      stage: 'DOCUMENT',
      interview_round: 0,
      applied_on: '2026-12-01',
      career_summary: '',
      portfolio_link: null,
      days_in_stage: 5,
      is_overdue: true,
      memo: '',
      updated_at: 'u1',
    }
    const saved = (changes: Partial<Applicant>): Applicant => ({ ...applicant, updated_at: 'u2', ...changes })

    beforeEach(async () => {
      vi.mocked(getPostings).mockResolvedValue(
        ['A', 'B'].map((id) => ({
          ...posting(id),
          stage_counts: { DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 0 },
          overdue_count: 1,
        })),
      )
      vi.mocked(getBoard).mockImplementation(async (id) => ({ ...board(id), applicants: id === 'A' ? [applicant] : [] }))
      await state().open()
    })

    it('받은 updated_at으로 메모를 저장하고, 새 updated_at으로 이어서 정보를 고친다', async () => {
      vi.mocked(updateMemo).mockResolvedValue(saved({ memo: '메모' }))
      vi.mocked(updateApplicant).mockResolvedValue(saved({ updated_at: 'u3', name: '지원자B', is_overdue: false }))

      state().changeMemo(1, ' 메모 ')
      await state().saveMemo(1)

      expect(updateMemo).toHaveBeenCalledExactlyOnceWith({ applicant_id: 1, updated_at: 'u1', memo: '메모' })
      expect(state()).toMatchObject({ memoDrafts: {}, savingIds: [] })

      await state().editApplicant(1, shown()!.applicants[0].updated_at!, { name: '지원자B' })

      expect(updateApplicant).toHaveBeenCalledExactlyOnceWith({ applicant_id: 1, updated_at: 'u2', name: '지원자B' })
      expect(shown()!.applicants[0]).toMatchObject({ name: '지원자B', updated_at: 'u3' })
      expect(state().postings[0]).toMatchObject({ overdue_count: 0 })
    })

    it('고치지 않은 메모는 보내지 않는다', async () => {
      await state().saveMemo(1)
      state().changeMemo(1, '  ')
      await state().saveMemo(1)

      expect(updateMemo).not.toHaveBeenCalled()
    })

    it('메모 저장에 실패하면 적은 값을 두고 이유를 보여준다', async () => {
      vi.mocked(updateMemo).mockRejectedValue(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
      state().changeMemo(1, '메모')

      await state().saveMemo(1)

      expect(state()).toMatchObject({
        memoDrafts: { 1: '메모' },
        memoErrors: { 1: '다른 사람이 먼저 바꿨습니다' },
        savingIds: [],
      })
    })

    it('메모를 취소하면 초안과 이유를 버리고 보내지 않는다', async () => {
      vi.mocked(updateMemo).mockRejectedValue(new ApiError(400, 'CODE', '실패'))
      state().changeMemo(1, '메모')
      await state().saveMemo(1)
      vi.mocked(updateMemo).mockClear()

      state().cancelMemo(1)
      await state().saveMemo(1)

      expect(state()).toMatchObject({ memoDrafts: {}, memoErrors: {} })
      expect(updateMemo).not.toHaveBeenCalled()
    })

    it('저장하는 동안에는 그 지원자의 옮기기, 수정, 메모 저장을 모두 막는다', async () => {
      const slow = deferred<Applicant>()
      vi.mocked(updateMemo).mockReturnValue(slow.promise)
      state().changeMemo(1, '메모')

      const first = state().saveMemo(1)
      await state().saveMemo(1)
      await state().moveApplicant(1, 'ONBOARDING')
      await expect(state().editApplicant(1, 'u1', { name: '지원자B' })).rejects.toThrow()

      expect(state().savingIds).toEqual([1])
      expect(updateMemo).toHaveBeenCalledTimes(1)
      expect(moveStage).not.toHaveBeenCalled()
      expect(updateApplicant).not.toHaveBeenCalled()
      slow.resolve(saved({ memo: '메모' }))
      await first
      expect(state().savingIds).toEqual([])
    })

    it('옮기는 동안에는 수정과 메모를 보내지 않는다', async () => {
      const slow = deferred<Applicant>()
      vi.mocked(moveStage).mockReturnValue(slow.promise)
      const moving = state().moveApplicant(1, 'ONBOARDING')

      state().changeMemo(1, '메모')
      await state().saveMemo(1)
      await expect(state().editApplicant(1, 'u1', { name: '지원자B' })).rejects.toThrow()

      expect(updateMemo).not.toHaveBeenCalled()
      expect(updateApplicant).not.toHaveBeenCalled()
      slow.resolve(saved({ stage: 'ONBOARDING' }))
      await moving
    })

    it('정보 수정에 실패하면 에러를 던지고 잠금을 푼다', async () => {
      vi.mocked(updateApplicant).mockRejectedValue(new ApiError(400, 'CODE', '실패'))

      await expect(state().editApplicant(1, 'u1', { name: '지원자B' })).rejects.toThrow('실패')

      expect(state().savingIds).toEqual([])
      expect(shown()?.applicants).toEqual([applicant])
    })

    it('다른 공고를 펼친 뒤 늦게 온 결과는 새 보드에 넣지 않고 원래 보드에 넣는다', async () => {
      const slow = deferred<Applicant>()
      vi.mocked(updateApplicant).mockReturnValue(slow.promise)
      const editing = state().editApplicant(1, 'u1', { name: '지원자B' })

      await state().togglePosting('B')
      slow.resolve(saved({ name: '지원자B' }))
      await editing

      expect(state()).toMatchObject({ expandedId: 'B', savingIds: [], boards: { A: { applicants: [{ name: '지원자B' }] } } })
      expect(shown()?.applicants).toEqual([])
    })

    it.each(['성공', '실패'])('다른 공고를 펼친 뒤 메모 저장이 늦게 %s해도 새 보드와 이유에 섞이지 않는다', async (result) => {
      const slow = deferred<Applicant>()
      vi.mocked(updateMemo).mockReturnValue(slow.promise)
      state().changeMemo(1, '메모')
      const saving = state().saveMemo(1)

      await state().togglePosting('B')
      if (result === '성공') slow.resolve(saved({ memo: '메모' }))
      else slow.reject(new ApiError(500, 'CODE', '실패'))
      await saving

      expect(state()).toMatchObject({ expandedId: 'B', memoErrors: {}, savingIds: [] })
      expect(shown()?.applicants).toEqual([])
    })

    it('삭제하면 카드, 선택, 메모 초안이 사라지고 공고 줄의 수가 보드와 같다', async () => {
      vi.mocked(deleteApplicant).mockResolvedValue()
      state().toggleApplicant(1)
      state().changeMemo(1, '메모')

      await state().removeApplicant(1)

      expect(deleteApplicant).toHaveBeenCalledExactlyOnceWith(1, 'u1')
      expect(state()).toMatchObject({ selectedId: null, memoDrafts: {}, savingIds: [] })
      expect(shown()?.applicants).toEqual([])
      expect(state().postings[0]).toMatchObject({ stage_counts: { DOCUMENT: 0 }, overdue_count: 0 })
    })

    it('다른 지원자를 고른 뒤에 삭제가 끝나면 선택은 그대로다', async () => {
      const slow = deferred<void>()
      vi.mocked(deleteApplicant).mockReturnValue(slow.promise)
      state().toggleApplicant(1)
      const removing = state().removeApplicant(1)

      state().toggleApplicant(2)
      slow.resolve()
      await removing

      expect(state().selectedId).toBe(2)
    })

    it('삭제에 실패하면 카드와 선택을 두고 이유를 보여준다', async () => {
      vi.mocked(deleteApplicant).mockRejectedValue(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
      state().toggleApplicant(1)

      await state().removeApplicant(1)

      expect(shown()?.applicants).toEqual([applicant])
      expect(state()).toMatchObject({
        selectedId: 1,
        deleteErrors: { 1: '다른 사람이 먼저 바꿨습니다' },
        savingIds: [],
      })
      expect(state().postings[0]).toMatchObject({ overdue_count: 1 })
    })

    it('삭제하는 동안에는 그 지원자의 옮기기, 수정, 메모, 삭제를 모두 막는다', async () => {
      const slow = deferred<void>()
      vi.mocked(deleteApplicant).mockReturnValue(slow.promise)
      state().changeMemo(1, '메모')
      const removing = state().removeApplicant(1)

      await state().removeApplicant(1)
      await state().saveMemo(1)
      await state().moveApplicant(1, 'ONBOARDING')
      await expect(state().editApplicant(1, 'u1', { name: '지원자B' })).rejects.toThrow()

      expect(deleteApplicant).toHaveBeenCalledTimes(1)
      expect(updateMemo).not.toHaveBeenCalled()
      expect(moveStage).not.toHaveBeenCalled()
      expect(updateApplicant).not.toHaveBeenCalled()
      slow.resolve()
      await removing
    })

    it('다른 공고를 펼친 뒤 삭제가 끝나면 새 보드는 두고 원래 공고 줄에서만 뺀다', async () => {
      const slow = deferred<void>()
      vi.mocked(deleteApplicant).mockReturnValue(slow.promise)
      const removing = state().removeApplicant(1)

      await state().togglePosting('B')
      slow.resolve()
      await removing

      expect(state().expandedId).toBe('B')
      expect(shown()?.applicants).toEqual([])
      expect(state().postings[0]).toMatchObject({ stage_counts: { DOCUMENT: 0 }, overdue_count: 0 })
      expect(state().postings[1]).toMatchObject({ stage_counts: { DOCUMENT: 0 }, overdue_count: 0 })
    })

    it('삭제하는 사이 새로고침했으면 한 번 더 받아 맞춘다', async () => {
      const slow = deferred<void>()
      vi.mocked(deleteApplicant).mockReturnValue(slow.promise)
      const removing = state().removeApplicant(1)
      await state().open()
      vi.mocked(getBoard).mockResolvedValue(board('A'))

      slow.resolve()
      await removing

      expect(shown()!.applicants).toEqual([])
      expect(state().postings[0]).toMatchObject({ stage_counts: { DOCUMENT: 0 }, overdue_count: 0 })
    })
  })
})
