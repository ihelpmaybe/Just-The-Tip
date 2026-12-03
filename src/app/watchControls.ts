import type { Saved } from '../state/settings'
import type { WatcherStatus } from '../chain/watcher'
import type { createWatchSession } from './watchSession'

export type WatchControlsDeps = {
  getState: () => Saved
  setState: (next: Saved) => void
  persistSettings: (s: Saved) => boolean
  persist: () => void
  showError: (msg: string) => void
  paintWatch: () => void
  getWatchStatus: () => WatcherStatus
  setWatchStatus: (s: WatcherStatus) => void
  watchSession: ReturnType<typeof createWatchSession>
}

export function createWatchControls(deps: WatchControlsDeps) {
  function stopWatch() {
    const state = deps.getState()
    deps.watchSession.stop(state)
    deps.setState({ ...state, watchLive: false, watchLiveSince: 0 })
    deps.persistSettings({
      ...deps.getState(),
      watchLive: false,
      watchLiveSince: 0,
    })
    deps.paintWatch()
  }

  async function startWatch() {
    deps.persist()
    const state = deps.getState()
    const result = await deps.watchSession.start(state)
    if (result === 'missing-target') {
      deps.setState({ ...state, watchLive: false, watchLiveSince: 0 })
      deps.persistSettings({
        ...deps.getState(),
        watchLive: false,
        watchLiveSince: 0,
      })
      deps.showError(
        'Enter a tip wallet on Home, or enable Watch chain events and tick at least one pool, bridge, or custom event On',
      )
      deps.paintWatch()
      return
    }
    if (result === 'failed') {
      deps.paintWatch()
      return
    }
    const nextSince = state.watchLiveSince || Date.now()
    deps.setState({
      ...state,
      watchLive: true,
      watchLiveSince: nextSince,
    })
    deps.persistSettings({
      ...deps.getState(),
      watchLive: true,
      watchLiveSince: nextSince,
    })
    deps.showError('')
    deps.paintWatch()
  }

  return { stopWatch, startWatch }
}