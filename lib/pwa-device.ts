export function isStandaloneDisplay() {
  const mediaStandalone = window.matchMedia('(display-mode: standalone)').matches
  const iosStandalone = 'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return mediaStandalone || iosStandalone
}

export function isAndroidDevice() {
  return /Android/i.test(navigator.userAgent)
}

export const INSTALL_PROMO_SEEN_KEY = 'mm-app-install-promo-seen'
export const INSTALL_PROMO_PENDING_KEY = 'mm-app-install-promo-pending'

export function markInstallPromoPending() {
  try {
    localStorage.setItem(INSTALL_PROMO_PENDING_KEY, '1')
  } catch {
    // Soukromé okno může localStorage zablokovat.
  }
}

export function markInstallPromoSeen() {
  try {
    localStorage.setItem(INSTALL_PROMO_SEEN_KEY, '1')
    localStorage.removeItem(INSTALL_PROMO_PENDING_KEY)
  } catch {
    // Soukromé okno může localStorage zablokovat.
  }
}

export function hasSeenInstallPromo() {
  try {
    return localStorage.getItem(INSTALL_PROMO_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function hasPendingInstallPromo() {
  try {
    return localStorage.getItem(INSTALL_PROMO_PENDING_KEY) === '1'
  } catch {
    return false
  }
}
