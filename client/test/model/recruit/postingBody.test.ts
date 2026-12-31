import { describe, expect, it } from 'vitest'
import { bodyLength, bodyLengthText, MAX_BODY_LENGTH, normalizeBody } from '../../../src/model/recruit/postingBody.ts'
import { longHtml } from '../../support/longHtml.ts'

describe('postingBody의 글자 수', () => {
  it('server처럼 줄바꿈을 맞추고 앞뒤 공백을 뺀 뒤 센다', () => {
    expect(normalizeBody(' \n<p>a</p>\r\n<p>b</p>\r<p>  c</p> \r\n')).toBe('<p>a</p>\n<p>b</p>\n<p>  c</p>')
    expect(bodyLength('  a\r\nb  ')).toBe(3)
  })

  it('UTF-16 길이로 센다', () => {
    expect(bodyLength('가😀')).toBe(3)
    expect(bodyLength(longHtml())).toBe(MAX_BODY_LENGTH)
  })

  it('세 자리마다 쉼표를 넣는다', () => {
    expect(bodyLengthText(1240)).toBe('1,240 / 45,000자')
    expect(bodyLengthText(0)).toBe('0 / 45,000자')
  })
})
