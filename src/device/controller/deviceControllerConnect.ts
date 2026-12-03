import {
  ButtplugBrowserWebsocketClientConnector,
  ButtplugClient,
} from 'buttplug'
import { isEmptyLovenseLocalIp } from '../lovense'
import {
  LovenseWebBluetooth,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  type WebBleToyInfo,
} from '../webBluetooth'
import { refreshIntifaceStatus } from './intiface'
import { agentDbg } from '../../debugAgentLog'
import { runFullScopeLovenseCheck, type ScopeCheckResult } from '../fullScopeCheck'
import type { DeviceBackend } from './types'
import { isLovenseBridgeBackend } from './types'
import { DeviceControllerCore } from './deviceControllerCore'

export class DeviceControllerConnect extends DeviceControllerCore {
  async runFullScopeCheck(): Promise<ScopeCheckResult> {
    if (!isLovenseBridgeBackend(this.backend) || !this.lovense.base) {
      throw new Error(
        'Connect Lovense Connect first',
      )
    }
    this.push('Full-scope check running...')
    const result = await runFullScopeLovenseCheck(this.lovense)
    this.push(result.summary)
    return result
  }

  /**
   * Start BLE picker from a click handler (user activation).
   * Must call openPickerFromUserGesture with nothing awaited before it.
   * Electron multi-select sets window.__jttBlePendingLinks for chained picks.
   */
  openBluetoothPicker(): Promise<WebBleToyInfo> {
    if (!webBluetoothSupported()) {
      return Promise.reject(new Error(webBluetoothUnavailableMessage()))
    }
    this.backend = 'bluetooth'
    // requestDevice on the same tick as the click (no status paint before).
    const pick = this.ble.openPickerFromUserGesture()
    return pick
      .then((device) =>
        this.ble.attachChosenDevice(device, {
          onPicked: (name) => {
            const label = String(name || 'device').replace(/^LVS-/i, '')
            this.push(`Connecting · ${label}…`)
          },
        }),
      )
      .then(async (info) => {
        // Desktop picker may have queued more deviceIds — each needs its own
        // requestDevice round (Web Bluetooth returns one device per call).
        const extraRaw = (window as unknown as { __jttBlePendingLinks?: unknown })
          .__jttBlePendingLinks
        let extra = Math.max(0, Math.floor(Number(extraRaw) || 0))
        ;(window as unknown as { __jttBlePendingLinks?: number }).__jttBlePendingLinks = 0
        const errors: string[] = []
        while (extra > 0) {
          extra -= 1
          try {
            const next = await this.ble.openPickerFromUserGesture()
            await this.ble.attachChosenDevice(next, {
              onPicked: (name) => {
                const label = String(name || 'device').replace(/^LVS-/i, '')
                this.push(`Connecting · ${label}…`)
              },
            })
          } catch (e) {
            errors.push(e instanceof Error ? e.message : String(e))
            // Drain remaining chooser rounds so the modal can close.
            while (extra > 0) {
              extra -= 1
              try {
                await this.ble.openPickerFromUserGesture()
              } catch {
                /* ignore */
              }
            }
            break
          }
        }
        const names = this.ble
          .allInfo()
          .map((t) => t.name)
          .filter(Boolean)
        this.push(
          names.length > 1
            ? `Linked · ${names.join(' · ')}`
            : `Linked · ${info.name}`,
        )
        if (errors.length && names.length) {
          this.push(`Some toys failed · ${errors[0]}`)
        } else if (errors.length) {
          throw new Error(errors[0] || 'Link failed')
        }
        return info
      })
      .catch((e) => {
        // Keep remaining toys; only show disconnected if none left
        if (!this.ble.linked) this.push('Not connected')
        else {
          const names = this.ble
            .allInfo()
            .map((t) => t.name)
            .filter(Boolean)
          this.push(`Linked · ${names.join(' · ')}`)
        }
        throw e
      })
  }

  async connect(backend: DeviceBackend, opts?: { skipPicker?: boolean; waitForAds?: boolean }) {
    if (backend === 'bluetooth') {
      if (this.backend !== 'bluetooth') {
        await this.disconnect(true)
      }
      if (!webBluetoothSupported()) {
        this.backend = 'bluetooth'
        this.push('Not connected')
        throw new Error(webBluetoothUnavailableMessage())
      }
      this.backend = 'bluetooth'
      if (opts?.skipPicker) {
        if (!this.ble.reconnecting && !this.ble.linked) {
          this.push('Reconnecting toys…')
        }
        const result = await this.ble.tryReconnectKnown({
          waitForAds: opts.waitForAds,
        })
        // #region agent log
        agentDbg('C', 'controller.ts:connect skipPicker', 'reconnect finished', {
          waitForAds: opts.waitForAds,
          linked: result.linked,
          permitted: result.permitted,
          names: result.names,
          permittedNames: result.permittedNames,
        })
        // #endregion
        if (result.linked > 0) {
          const extra =
            result.permitted > result.linked
              ? ` · recovering ${result.permitted - result.linked}`
              : ''
          this.push(`Linked · ${result.names.join(' · ')}${extra}`)
          return
        }
        const remembered = LovenseWebBluetooth.loadRememberedNames()
        if (result.permitted > 0) {
          this.push(
            this.ble.reconnecting
              ? 'Reconnecting toys…'
              : `Browser still remembers ${result.permitted} · power toys on, then Connect again`,
          )
          return
        }
        if (remembered.length > 0) {
          // OS “Paired” list ≠ page permission. User must pick each toy once per session
          // when getDevices() is empty (common on Windows Chrome).
          this.push(
            this.ble.reconnecting
              ? 'Reconnecting toys…'
              : `After refresh: Connect, then Add toy for each other paired toy · had ${remembered.length}`,
          )
          return
        }
        this.push('Not connected')
        return
      }
      // Prefer openBluetoothPicker from UI; this path still works
      this.push('Selecting device…')
      try {
        const info = await this.ble.connectFromPicker()
        this.push(`Linked · ${info.name}`)
        return
      } catch (e) {
        this.push('Not connected')
        throw e
      }
    }

    await this.disconnect(true)
    this.backend = backend

    if (backend === 'intiface') {
      const client = new ButtplugClient('Just The Tip')
      const connector = new ButtplugBrowserWebsocketClientConnector(
        this.intifaceUrl,
      )
      client.addListener('deviceadded', () => refreshIntifaceStatus(this.client, (m) => this.push(m),))
      client.addListener('deviceremoved', () => refreshIntifaceStatus(this.client, (m) => this.push(m),))
      try {
        await client.connect(connector)
      } catch (e) {
        this.backend = 'intiface'
        const msg = e instanceof Error ? e.message : String(e)
        this.push('Not connected')
        throw new Error(`Intiface unavailable (${msg})`)
      }
      this.client = client
      await client.startScanning()
      refreshIntifaceStatus(this.client, (m) => this.push(m),'Intiface connected')
      return
    }

    if (backend === 'emu') {
      this.backend = 'lovense'
      this.push('Unavailable')
      throw new Error('Local emulator is disabled')
    }

    const bridge: DeviceBackend =
      backend === 'lovense-remote' ? 'lovense-remote' : 'lovense'
    const remote = bridge === 'lovense-remote'

    if (isEmptyLovenseLocalIp(this.lovenseRaw)) {
      if (remote) {
        this.backend = bridge
        this.push('Local IP needed')
        throw new Error(
          'Paste the Local IP from Lovense Remote → Game Mode (Enable LAN)',
        )
      }
      this.backend = 'lovense'
      this.push('Searching this Wi‑Fi…')
      const found = await this.lovense.discover()
      if (!found.ok || !found.localIp) {
        this.push('Not found')
        throw new Error(
          found.error ||
            'Open Lovense Connect on this Wi‑Fi, then paste the Local IP it shows',
        )
      }
      this.setLovenseLocalIp(found.localIp)
    }

    const rawIp = this.lovenseRaw.trim()
    const isLoopback =
      /^127\.0\.0\.1\b/i.test(rawIp) ||
      /^localhost\b/i.test(rawIp) ||
      /\/\/127\.0\.0\.1\b/i.test(rawIp) ||
      /\/\/localhost\b/i.test(rawIp)
    if (isLoopback) {
      this.backend = bridge
      this.push('Invalid endpoint')
      throw new Error(
        remote
          ? 'Local IP must be the phone/PC running Remote Game Mode on the LAN'
          : 'Local IP must be the Connect host on the LAN',
      )
    }

    this.push('Connecting…')
    const result = await this.lovense.probe(
      this.lovenseRaw,
      remote ? { mode: 'remote' } : undefined,
    )
    if (!result.ok || !result.base) {
      this.backend = bridge
      this.lovense.clear()
      this.push('Offline')
      throw new Error(
        [
          remote
            ? 'Could not reach Lovense Remote'
            : 'Could not reach Lovense Connect',
          result.error || '',
        ]
          .filter(Boolean)
          .join(' — '),
      )
    }

    this.backend = bridge
    this.push(result.detail || `Linked · ${result.base}`)
  }

  async disconnect(silent = false) {
    this.abortAllPlays()
    const lovenseBase = isLovenseBridgeBackend(this.backend)
      ? this.lovense.base
      : ''
    const lovenseToys = lovenseBase ? [...this.lovense.toys] : []
    // Drop the local link first so Disconnect is instant even if Connect hangs.
    if (lovenseBase) this.lovense.clear()

    if (this.backend === 'bluetooth' || this.ble.linked) {
      try {
        await Promise.race([
          this.ble.disconnect(true),
          new Promise<void>((r) => setTimeout(r, 2_000)),
        ])
      } catch {
        /* ignore */
      }
    }
    if (this.client?.connected) {
      try {
        await Promise.race([
          (async () => {
            await this.client?.stopAllDevices()
            await this.client?.disconnect()
          })(),
          new Promise<void>((r) => setTimeout(r, 2_000)),
        ])
      } catch {
        /* ignore */
      }
    }
    if (lovenseBase) {
      void Promise.race([
        this.lovense.stopOn(lovenseBase, lovenseToys),
        new Promise<void>((r) => setTimeout(r, 2_000)),
      ]).catch(() => {})
    }
    // Keep backend selection when disconnecting so Scan/Connect stay on Bluetooth
    const prevBackend = this.backend
    this.client = null
    this.backend =
      prevBackend === 'bluetooth' ||
      prevBackend === 'intiface' ||
      prevBackend === 'lovense' ||
      prevBackend === 'lovense-remote'
        ? prevBackend
        : 'lovense'
    if (!silent) this.push('Disconnected')
  }

  async scan(preferred?: DeviceBackend) {
    const path = preferred || this.backend
    if (path === 'bluetooth') {
      await this.openBluetoothPicker()
      return
    }
    if (isLovenseBridgeBackend(path)) {
      this.backend = path
      const remote = path === 'lovense-remote'
      if (isEmptyLovenseLocalIp(this.lovenseRaw)) {
        if (remote) {
          this.push('Local IP needed')
          throw new Error(
            'Paste the Local IP from Lovense Remote → Game Mode (Enable LAN)',
          )
        }
        this.push('Searching this Wi‑Fi…')
        const found = await this.lovense.discover()
        if (!found.ok || !found.localIp) {
          this.push('Not found')
          throw new Error(
            found.error ||
              'Open Lovense Connect on this Wi‑Fi, then paste the Local IP it shows',
          )
        }
        this.setLovenseLocalIp(found.localIp)
      }
      this.push('Refreshing toys...')
      const result = await this.lovense.probe(
        this.lovenseRaw,
        remote ? { mode: 'remote' } : undefined,
      )
      if (!result.ok) throw new Error(result.error || 'Probe failed')
      this.push(result.detail || 'ok')
      return
    }
    if (this.client?.connected) {
      await this.client.startScanning()
      refreshIntifaceStatus(this.client, (m) => this.push(m),'Scanning...')
      return
    }
    throw new Error('Not connected')
  }

  /**
   * Solid full-power hold — motor sanity check (Home Test uses the full tip path instead).
   * One toy only (round-robin among buzz-on toys).
   */
}
