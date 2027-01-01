import { describe, expect, it } from 'vitest'
import { hasSkill, matchesSkills, rankSkills, searchSkills, toggleSkill } from '../../../src/model/recruit/skill.ts'

describe('skill', () => {
  it('대소문자, 앞뒤 공백, 자모 차이를 무시하고, 다른 언어의 이름은 다른 스킬이다', () => {
    expect(hasSkill(['Photoshop'], ' photoshop ')).toBe(true)
    expect(hasSkill(['포토샵'], '포토샵'.normalize('NFD'))).toBe(true)
    expect(hasSkill(['Photoshop'], '포토샵')).toBe(false)
  })

  it('가진 사람이 많은 순, 같으면 가나다순이며 한 사람은 한 번만 센다', () => {
    const people = [['일본어', '피그마', 'Figma', 'figma '], ['포토샵', '일본어'], ['포토샵'], ['포토샵']]

    expect(rankSkills(people)).toEqual(['포토샵', '일본어', '피그마', 'Figma'])
  })

  it('적은 글자가 든 스킬과 고른 스킬만 남긴다', () => {
    const skills = ['포토샵', '일본어', '피그마']

    expect(searchSkills(skills, ' 포토 ', ['일본어'])).toEqual(['포토샵', '일본어'])
    expect(searchSkills(skills, '', [])).toEqual(skills)
  })

  it('고른 스킬을 모두 가져야 하고, 고르지 않으면 모두 맞는다', () => {
    expect(matchesSkills(['포토샵', '일본어'], ['포토샵', '일본어'])).toBe(true)
    expect(matchesSkills(['포토샵'], ['포토샵', '일본어'])).toBe(false)
    expect(matchesSkills([], [])).toBe(true)
  })

  it('다시 고르면 뺀다', () => {
    expect(toggleSkill(['포토샵'], '일본어')).toEqual(['포토샵', '일본어'])
    expect(toggleSkill(['Photoshop', '일본어'], 'photoshop')).toEqual(['일본어'])
  })
})
