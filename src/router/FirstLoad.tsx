import { appConfig } from '@/config/app.config'

/** What shows while the first page loads: the preloader's red, when it is about to play, so nothing flashes. */
export function FirstLoad() {
  const { enabled, storageKey, background } = appConfig.preloader
  if (!enabled || sessionStorage.getItem(storageKey) === 'true') return null
  return <div style={{ position: 'fixed', inset: 0, background }} />
}
