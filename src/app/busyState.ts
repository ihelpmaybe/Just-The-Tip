export function createBusyState(opts: {
  getUiReady: () => boolean
  onPaintDevice: () => void
  actionButtons: HTMLButtonElement[]
  getDeviceConnected: () => boolean
}) {
  let busy = false
  let busyWatchdog: ReturnType<typeof setTimeout> | null = null

  function applyBusyToActions() {
    for (const b of opts.actionButtons) {
      if (b.id === 'btn-stop' || b.id === 'btn-disconnect') continue
      if (busy) {
        b.disabled = true
        continue
      }
      if (b.id === 'btn-scan') {
        b.disabled = !opts.getDeviceConnected()
        continue
      }
      b.disabled = false
    }
  }

  function setBusy(on: boolean) {
    busy = on
    if (busyWatchdog) {
      clearTimeout(busyWatchdog)
      busyWatchdog = null
    }
    if (on) {
      busyWatchdog = setTimeout(() => {
        busyWatchdog = null
        if (!busy) return
        busy = false
        if (opts.getUiReady()) opts.onPaintDevice()
        else applyBusyToActions()
      }, 25_000)
    }
    if (opts.getUiReady()) opts.onPaintDevice()
    else applyBusyToActions()
  }

  return { getBusy: () => busy, setBusy, applyBusyToActions }
}