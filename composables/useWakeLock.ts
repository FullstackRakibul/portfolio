// Keeps the screen awake while `on` is true and the page is visible (the Screen Wake Lock API). The browser
// lets the lock go whenever the tab is hidden, so it is asked for again on return. Does nothing where the API
// is missing; `supported` says whether to offer the setting at all.
import type { Ref } from 'vue'

interface Sentinel { released: boolean; release: () => Promise<void> }
type WithWakeLock = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } }

export function useWakeLock(on: Ref<boolean>) {
  const supported = ref(false)
  let lock: Sentinel | null = null

  async function acquire() {
    const api = (navigator as WithWakeLock).wakeLock
    if (!api || !on.value || document.visibilityState !== 'visible' || (lock && !lock.released)) return
    lock = await api.request('screen').catch(() => null) // refused (battery saver, no permission): no lock
  }
  function release() {
    lock?.release().catch(() => {})
    lock = null
  }
  const onVisible = () => { if (document.visibilityState === 'visible') acquire() }

  watch(on, v => (v ? acquire() : release()))
  onMounted(() => {
    supported.value = !!(navigator as WithWakeLock).wakeLock
    document.addEventListener('visibilitychange', onVisible)
    acquire()
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisible)
    release()
  })
  return { supported }
}
