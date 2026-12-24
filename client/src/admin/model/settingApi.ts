import { api } from '../../api/api.ts'

/** 시스템 설정. true면 그 레벨의 로그를 기록한다. */
export interface Setting {
  log_debug: boolean
  log_info: boolean
}

export async function getSetting(): Promise<Setting> {
  return (await api.get<Setting>('/admin/settings')).data
}

/** 설정을 모두 보내 바꾸고, 바뀐 설정을 받는다. */
export async function updateSetting({ log_debug, log_info }: Setting): Promise<Setting> {
  return (await api.put<Setting>('/admin/settings', { log_debug, log_info })).data
}
