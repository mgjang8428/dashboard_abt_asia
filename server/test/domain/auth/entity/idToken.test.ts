import { describe, expect, it } from 'vitest'
import { IdToken } from '../../../../src/domain/auth/entity/idToken.ts'

const now = new Date('2026-12-23T01:00:00Z')
const fields = {
    iss: 'https://accounts.google.com',
    aud: 'client-id',
    exp: now.getTime() / 1000 + 1,
    sub: 'google-sub-1',
    email: 'fred@example.com',
    email_verified: true,
}

describe('IdToken', () => {
    it('모두 맞으면 잘못된 항목이 없다', () => {
        expect(new IdToken(fields).findInvalidFields('client-id', now)).toEqual([])
    })

    it.each([
        ['iss', 'https://accounts.google.com.example.com'],
        ['aud', 'other-client-id'],
        ['exp', now.getTime() / 1000],
        ['exp', undefined],
        ['sub', ''],
        ['sub', undefined],
        ['email', undefined],
        ['email_verified', false],
        ['email_verified', 'false'],
        ['email_verified', undefined],
    ])('%s가 %s이면 잘못된 항목으로 찾는다', (name, value) => {
        const idToken = new IdToken({ ...fields, [name]: value })

        expect(idToken.findInvalidFields('client-id', now)).toEqual([name])
    })
})
