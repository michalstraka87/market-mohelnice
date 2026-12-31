export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type InstallListener = (event: BeforeInstallPromptEvent | null) => void

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<InstallListener>()
let capturing = false

function notify() {
  listeners.forEach(listener => listener(deferredPrompt))
}

export function getDeferredInstallPrompt() {
  return deferredPrompt
}

export function subscribeInstallPrompt(listener: InstallListener) {
  listeners.add(listener)
  listener(deferredPrompt)
  return () => {
    listeners.delete(listener)
  }
}

export function startInstallPromptCapture() {
  if (typeof window === 'undefined' || capturing) return
  capturing = true

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    notify()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

export async function promptAppInstall() {
  const promptEvent = deferredPrompt
  if (!promptEvent) return 'unavailable' as const

  await promptEvent.prompt()
  const { outcome } = await promptEvent.userChoice
  deferredPrompt = null
  notify()
  return outcome
}
