import { asClass } from 'awilix/browser'
import { vi } from 'vitest'
import { container } from '../../src/config/container.ts'
import { PropertySettingRepository } from '../../src/domain/setting/repository/settingRepository.ts'
import { registerFakes } from './fakes.ts'

/**
 * 가짜 컨테이너에 실제 설정 저장소를 쓰고, 스크립트 속성만 가짜로 바꾼다. 돌려준 객체의 values가 저장된 속성이다.
 * 끝나면 vi.unstubAllGlobals()를 부른다.
 */
export function registerFakesWithProperties() {
    const properties = {
        values: { CLEANED_DATA_SHEETS: 'sheet-id' } as Record<string, string>,
        /** 저장한 속성 이름. */
        writes: [] as string[],
    }
    vi.stubGlobal('PropertiesService', {
        getScriptProperties: () => ({
            getProperty: (name: string) => properties.values[name] ?? null,
            setProperty: (name: string, value: string) => {
                properties.writes.push(name)
                properties.values[name] = value
            },
            setProperties: (values: Record<string, string>) => {
                properties.writes.push(...Object.keys(values))
                Object.assign(properties.values, values)
            },
        }),
    })
    const { cradle } = registerFakes(container).register({ settingRepository: asClass(PropertySettingRepository).singleton() })
    return { cradle, properties }
}
