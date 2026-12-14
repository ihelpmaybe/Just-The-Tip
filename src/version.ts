/** Ship version — keep in lockstep with package.json */
export const APP_NAME = 'Just The Tip'
/** Filenames / npm / Lovense platform header. Not a localStorage key. */
export const APP_SLUG = 'just-the-tip'
export const APP_VERSION = '2.0.29'
/** App lockup (PNG). PulseChain mark stays under public/brand/. */
function appLogoPath() {
  try {
    const base = import.meta.env?.BASE_URL || '/'
    return `${base}brand/just-the-tip-logo.png`
  } catch {
    return '/brand/just-the-tip-logo.png'
  }
}
export const APP_LOGO = appLogoPath()
