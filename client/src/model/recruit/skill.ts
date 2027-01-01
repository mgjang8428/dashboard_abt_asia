/** 스킬 이름은 앞뒤 공백, 대소문자, 한글 자모 차이를 무시하고 비교한다. */
function skillKey(skill: string): string {
  return skill.normalize('NFC').trim().toLowerCase()
}

export function hasSkill(skills: string[], skill: string): boolean {
  const key = skillKey(skill)
  return skills.some((item) => skillKey(item) === key)
}

/** 쉼표나 줄바꿈으로 나눈 글을 스킬에 더한다. 빈 값과 이미 있는 스킬은 넣지 않는다. */
export function addSkills(skills: string[], text: string): string[] {
  const next = [...skills]
  for (const part of text.split(/[,\n]/)) {
    const skill = part.trim()
    if (skill && !hasSkill(next, skill)) next.push(skill)
  }
  return next
}

/** 가진 사람이 많은 순, 같으면 가나다순. people에는 사람마다의 스킬을 넘긴다. */
export function rankSkills(people: string[][]): string[] {
  const counts = new Map<string, { name: string; count: number }>()
  for (const skills of people) {
    // 한 사람이 같은 스킬을 두 번 적었어도 한 번만 센다
    const own = skills.filter((skill, index) => skills.findIndex((other) => skillKey(other) === skillKey(skill)) === index)
    for (const skill of own) {
      const counted = counts.get(skillKey(skill))
      counts.set(skillKey(skill), { name: counted?.name ?? skill.trim(), count: (counted?.count ?? 0) + 1 })
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
    .map(({ name }) => name)
}

/** 적은 글자가 든 스킬. 고른 스킬은 늘 남긴다. */
export function searchSkills(skills: string[], query: string, selected: string[]): string[] {
  const key = skillKey(query)
  return skills.filter((skill) => skillKey(skill).includes(key) || hasSkill(selected, skill))
}

/** 고른 스킬을 모두 가졌는지. */
export function matchesSkills(skills: string[], selected: string[]): boolean {
  return selected.every((skill) => hasSkill(skills, skill))
}

/** 고른 스킬에 넣거나 뺀다. */
export function toggleSkill(selected: string[], skill: string): string[] {
  return hasSkill(selected, skill)
    ? selected.filter((item) => skillKey(item) !== skillKey(skill))
    : [...selected, skill]
}
