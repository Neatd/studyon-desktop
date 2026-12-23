import { isTauri } from './sqlite'

/** 시스템 알림. 권한이 없으면 한 번 요청하고, 거절하면 조용히 넘어간다 */
export async function notify(title: string, body: string) {
  try {
    if (isTauri) {
      const n = await import('@tauri-apps/plugin-notification')
      let granted = await n.isPermissionGranted()
      if (!granted) granted = (await n.requestPermission()) === 'granted'
      if (granted) n.sendNotification({ title, body })
      return
    }
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') await Notification.requestPermission()
    if (Notification.permission === 'granted') new Notification(title, { body })
  } catch (e) {
    console.warn('알림을 보내지 못했습니다', e)
  }
}
