import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '../../src/store/auth/authStore.ts'
import { useNavigationStore } from '../../src/store/navigationStore.ts'

describe('navigationStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ status: 'loggedIn' })
    useNavigationStore.getState().openPage('admin')
  })

  it.each(['checking', 'loggedOut', 'error'] as const)('로그인 상태가 %s가 되면 고른 화면을 지운다', (status) => {
    useAuthStore.setState({ status })
    expect(useNavigationStore.getState().selected).toBeNull()

    useAuthStore.setState({ status: 'loggedIn' })
    expect(useNavigationStore.getState().selected).toBeNull()
  })

  it('로그인된 동안에는 고른 화면을 남긴다', () => {
    useAuthStore.setState({ status: 'loggedIn', me: null })

    expect(useNavigationStore.getState().selected).toBe('admin')
  })
})
