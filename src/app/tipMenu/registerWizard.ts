// @ts-nocheck — split from tipMenuStudio; behavior unchanged.
import { isAddress } from 'viem'
import { trapFocus } from '../../ui/focusTrap'
import {
  paintPatternCatalog,
} from '../../ui/patternCatalog'
import {
  defFromWizardFields,
  fillTagList,
  fillWizardNeeds,
  paintMotorStrengthEditors,
  paintStrengthEditors,
  readMotorStrengthEditors,
  readStrengthEditors,
  readStepMotorEditors,
  readWizardNeeds,
  type WizardMode,
} from '../../ui/patternWizard'
import { buildPatternSvg, vizMotorLanes, vizStepsForPattern } from '../../ui/patternViz'
import {
  capabilityFromProductProfile,
  toyProductProfile,
} from '../../utils/toyIdentity'

import {
  getCatalogPattern,
  getPattern,
  isCatalogPattern,
  isCustomPattern,
  newCustomPatternId,
  patternLabel,
  patternMotorLanes,
  findPatternDuplicate,
  patternNeeds,
  patternTags,
  PATTERNS,
  type PatternId,
  type StepMotorCode,
} from '../../utils/patterns'

import type { TipMenuStudioBag } from './studioState'

export function registerWizard(studio: TipMenuStudioBag): void {
  studio.setWizardErr = function setWizardErr(msg: string | null, kind: 'err' | 'warn' = 'err') {
    const el = studio.$('wizard-err')
    if (!msg) {
      el.hidden = true
      el.textContent = ''
      el.classList.remove('wizard-dup-warn')
      return
    }
    el.hidden = false
    el.textContent = msg
    el.classList.toggle('wizard-dup-warn', kind === 'warn')
  }

  studio.wizardShowMotors = function wizardShowMotors(): boolean {
    return readWizardNeeds(studio.$('wizard-needs')).includes('multi')
  }

  studio.readWizardDraft = function readWizardDraft() {
    const box = studio.$('wizard-strengths')
    // Read whatever editor is on screen — the tick box may have just flipped.
    if (box.querySelector('.wizard-motor-row')) {
      const lanes = readMotorStrengthEditors(box)
      if (lanes.length) {
        studio.wizardLanes = lanes
        studio.wizardStrengths = lanes[0]!.map((_, i) =>
          Math.max(...lanes.map((lane) => lane[i] ?? 0)),
        )
      }
    } else {
      studio.wizardStrengths = readStrengthEditors(box)
      studio.wizardStepMotors = readStepMotorEditors(box)
    }
    studio.syncWizardMotorsLength()
    studio.syncWizardLanes()
  }

  studio.checkWizardDuplicate = function checkWizardDuplicate() {
    const mode = studio.$<HTMLInputElement>('wizard-mode').value as WizardMode
    const name = studio.$<HTMLInputElement>('wizard-name').value
    const intervalMs = Number(studio.$<HTMLInputElement>('wizard-interval').value) || 400
    const multi = studio.wizardShowMotors()
    const needs = readWizardNeeds(studio.$('wizard-needs'))
    const editingId =
      mode === 'edit' ? studio.$<HTMLInputElement>('wizard-id').value.trim() : ''
    if (!name.trim() && !studio.wizardStrengths.length) {
      studio.setWizardErr(null)
      return null
    }
    const dup = findPatternDuplicate(
      {
        name,
        strengths: studio.wizardStrengths.length ? studio.wizardStrengths : [4, 4, 0],
        intervalMs,
        stepMotors: multi ? studio.stepMotorsFromLanes(studio.wizardLanes) : undefined,
        motorStrengths: multi && studio.wizardLanes.length ? studio.wizardLanes : undefined,
        needs,
      },
      { excludeId: editingId || undefined },
    )
    if (!dup) {
      studio.setWizardErr(null)
      return null
    }
    studio.setWizardErr(
      dup.reason === 'name'
        ? `Duplicate name — already used by “${dup.name}”.`
        : `Duplicate pattern — same steps & timing as “${dup.name}”.`,
      'warn',
    )
    return dup
  }

  studio.paintWizardPreview = function paintWizardPreview() {
    const box = document.getElementById('wizard-preview')
    if (!box) return
    const intervalMs = Number(studio.$<HTMLInputElement>('wizard-interval').value) || 400
    const multi = studio.wizardShowMotors()
    const draft = {
      strengths: studio.wizardStrengths.length ? studio.wizardStrengths : [4, 4, 0],
      stepMotors: multi ? studio.wizardStepMotors : undefined,
      motorStrengths: multi ? studio.wizardLanes : undefined,
    }
    const lanes = vizMotorLanes(draft, multi ? 2 : 1)
    box.replaceChildren()
    box.classList.toggle('pattern-viz-multi', lanes.length > 1)
    for (let i = 0; i < lanes.length; i++) {
      if (lanes.length > 1) {
        const lane = document.createElement('span')
        lane.className = 'pattern-viz-lane'
        const lab = document.createElement('span')
        lab.className = 'pattern-viz-lane-label'
        lab.textContent = `M${i + 1}`
        lane.append(
          lab,
          buildPatternSvg(lanes[i]!, {
            w: 220,
            h: 28,
            intervalMs,
            animate: true,
          }),
        )
        box.append(lane)
      } else {
        box.append(
          buildPatternSvg(lanes[0] || vizStepsForPattern(draft), {
            w: 220,
            h: 36,
            intervalMs,
            animate: true,
          }),
        )
      }
    }
    studio.checkWizardDuplicate()
  }

  studio.paintWizardStrengths = function paintWizardStrengths() {
    const multi = studio.wizardShowMotors()
    const label = document.getElementById('wizard-strength-label')
    const hint = document.getElementById('wizard-strength-hint')
    if (label) {
      label.textContent = multi
        ? 'Strength steps (0–8) · one row per motor'
        : 'Strength steps (0–8)'
    }
    if (hint) {
      hint.textContent = multi
        ? 'Gemini / Edge: M1 and M2 each run their own row of beats. Set a box to 0 to keep that motor quiet for that beat.'
        : 'Each box is one beat of the vibe. Tick Multi-motor above for dual-motor toys.'
    }
    if (multi) {
      studio.syncWizardLanes()
      paintMotorStrengthEditors(studio.$('wizard-strengths'), studio.wizardLanes)
    } else {
      paintStrengthEditors(studio.$('wizard-strengths'), studio.wizardStrengths)
    }
    for (const el of studio.$('wizard-strengths').querySelectorAll('input, select')) {
      el.addEventListener('input', () => {
        studio.readWizardDraft()
        studio.paintWizardPreview()
      })
      el.addEventListener('change', () => {
        studio.readWizardDraft()
        studio.paintWizardPreview()
      })
    }
    studio.paintWizardPreview()
  }

  studio.syncWizardMotorsLength = function syncWizardMotorsLength() {
    while (studio.wizardStepMotors.length < studio.wizardStrengths.length) {
      studio.wizardStepMotors.push(0)
    }
    studio.wizardStepMotors = studio.wizardStepMotors.slice(0, studio.wizardStrengths.length)
  }

  /** Keep both motor lanes the same length as the step count. */
  studio.syncWizardLanes = function syncWizardLanes() {
    const n = studio.wizardStrengths.length
    const seeded = patternMotorLanes(
      { strengths: studio.wizardStrengths, stepMotors: studio.wizardStepMotors },
      2,
    )
    studio.wizardLanes = [0, 1].map((m) => {
      const lane = studio.wizardLanes[m] || []
      return Array.from({ length: n }, (_, i) =>
        lane[i] == null ? (seeded[m]?.[i] ?? 0) : lane[i]!,
      )
    })
  }

  /** L/R codes derived from the lanes, kept for readers that predate lanes. */
  studio.stepMotorsFromLanes = function stepMotorsFromLanes(lanes: number[][]): StepMotorCode[] {
    const [m1 = [], m2 = []] = lanes
    return (lanes[0] || []).map((_, i) => {
      const a = m1[i] ?? 0
      const b = m2[i] ?? 0
      if (a > 0 && b === 0) return 1
      if (b > 0 && a === 0) return 2
      return 0
    })
  }

  studio.openPatternWizard = function openPatternWizard(
    mode: WizardMode,
    id?: PatternId,
    opts?: { fromCatalog?: boolean },
  ) {
    studio.wizardReturnToCatalog = Boolean(opts?.fromCatalog)
    studio.setWizardErr(null)
    studio.$<HTMLInputElement>('wizard-mode').value = mode
    const title = studio.$('pattern-wizard-title')
    fillTagList(
      studio.$<HTMLDataListElement>('wizard-tag-list'),
      patternTags().filter((t) => t),
    )

    if (mode === 'edit' && id) {
      const p = getPattern(id)
      if (!p) return
      title.textContent = isCatalogPattern(id)
        ? `Edit ${p.name}`
        : `Edit pattern`
      studio.$<HTMLInputElement>('wizard-id').value = id
      studio.$<HTMLInputElement>('wizard-name').value = p.name
      studio.$<HTMLInputElement>('wizard-blurb').value = p.blurb
      studio.$<HTMLInputElement>('wizard-tag').value = p.tag || 'custom'
      studio.$<HTMLInputElement>('wizard-price').value = String(
        studio.state().patternPrices[id] ?? p.price,
      )
      studio.$<HTMLInputElement>('wizard-interval').value = String(p.intervalMs || 400)
      studio.wizardStrengths = p.strengths.slice()
      studio.wizardStepMotors = (p.stepMotors || []).slice() as StepMotorCode[]
      studio.syncWizardMotorsLength()
      studio.wizardLanes = patternMotorLanes(p, 2)
      fillWizardNeeds(studio.$('wizard-needs'), patternNeeds(p))
    } else {
      title.textContent = 'Create pattern'
      studio.$<HTMLInputElement>('wizard-id').value = ''
      studio.$<HTMLInputElement>('wizard-name').value = ''
      studio.$<HTMLInputElement>('wizard-blurb').value = ''
      studio.$<HTMLInputElement>('wizard-tag').value = 'custom'
      studio.$<HTMLInputElement>('wizard-price').value = '1000'
      studio.$<HTMLInputElement>('wizard-interval').value = '400'
      studio.wizardStrengths = [4, 4, 0]
      studio.wizardStepMotors = [0, 0, 0]
      studio.wizardLanes = [
        [4, 4, 0],
        [4, 4, 0],
      ]
      fillWizardNeeds(studio.$('wizard-needs'), [])
    }
    studio.paintWizardStrengths()
    studio.$('pattern-wizard').hidden = false
    if (typeof studio._releaseWizardTrap === 'function') studio._releaseWizardTrap()
    studio._releaseWizardTrap = trapFocus(studio.$('pattern-wizard'))
    studio.$<HTMLInputElement>('wizard-name').focus()
  }

  studio.closePatternWizard = function closePatternWizard() {
    if (typeof studio._releaseWizardTrap === 'function') {
      studio._releaseWizardTrap()
      studio._releaseWizardTrap = null
    }
    studio.$('pattern-wizard').hidden = true
    studio.setWizardErr(null)
    if (studio.wizardReturnToCatalog) {
      studio.wizardReturnToCatalog = false
      if (studio.$('pattern-catalog').hidden) studio.openPatternCatalog()
      else studio.paintCatalogBrowser()
    }
  }

  studio.fillCatalogToySelect = function fillCatalogToySelect() {
    const sel = studio.$<HTMLSelectElement>('pattern-catalog-toy')
    const prev = sel.value
    sel.replaceChildren()
    const all = document.createElement('option')
    all.value = ''
    all.textContent = 'All toys'
    sel.append(all)
    const profiles = [...TOY_PRODUCT_PROFILES].sort((a, b) =>
      a.title.localeCompare(b.title),
    )
    for (const p of profiles) {
      const opt = document.createElement('option')
      opt.value = p.id
      opt.textContent = p.title
      sel.append(opt)
    }
    if (prev && [...sel.options].some((o) => o.value === prev)) {
      sel.value = prev
      return
    }
    // Prefer the tip-menu active toy's product when opening.
    const linked = studio.ctx
      .getDeviceToys()
      .find((t) => t.id && t.id === studio.activePatternToyId)
    const fromLinked = linked
      ? toyProductProfile(linked.toyType) ||
        toyProductProfile(linked.name) ||
        null
      : null
    sel.value = fromLinked?.id || ''
  }

  studio.selectedCatalogCapability = function selectedCatalogCapability() {
    const id = studio.$<HTMLSelectElement>('pattern-catalog-toy').value.trim()
    if (!id) return null
    const profile = toyProductProfile(id)
    return profile ? capabilityFromProductProfile(profile) : null
  }

  /** Prefer a linked device matching the catalog product for Test. */
  studio.linkedToyIdForCatalogProduct = function linkedToyIdForCatalogProduct(productId: string): string | undefined {
    const want = productId.toLowerCase()
    const hit = studio.ctx.getDeviceToys().find((t) => {
      if (!t.id) return false
      const blob = `${t.toyType || ''} ${t.name || ''}`.toLowerCase()
      return blob.includes(want)
    })
    return hit?.id
  }

  studio.paintCatalogBrowser = function paintCatalogBrowser() {
    const search = studio.$<HTMLInputElement>('pattern-catalog-search').value
    const toy = studio.selectedCatalogCapability()
    const { shown, total } = paintPatternCatalog(
      studio.$('pattern-catalog-body'),
      {
        query: search,
        toy,
        prices: studio.state().patternPrices,
        ratings: studio.state().patternRatings,
        disabled: studio.state().disabledPatterns,
      },
      {
        onTest: (id) => {
          const productId = toy?.id || ''
          void studio.ctx.runPatternTest(
            1,
            0,
            id,
            patternLabel(id),
            productId
              ? studio.linkedToyIdForCatalogProduct(productId)
              : undefined,
          )
        },
        onEdit: (id) => {
          studio.openPatternWizard('edit', id, { fromCatalog: true })
        },
        onDuplicate: (id) => {
          studio.openPatternWizardFromTemplate(id, { fromCatalog: true })
        },
        onSelect: (id) => {
          studio.state().defaultPattern = id
          studio.ctx.saveSettings({ ...studio.ctx.readForm(), defaultPattern: id })
          studio.paintPatterns()
          studio.ctx.paintSession()
          studio.closePatternCatalog()
        },
        onRate: (id, stars) => {
          studio.state().patternRatings = { ...studio.state().patternRatings, [id]: stars }
          studio.ctx.saveSettings({
            ...studio.ctx.readForm(),
            patternRatings: studio.state().patternRatings,
          })
          studio.paintCatalogBrowser()
        },
        onAddToMenu: (id) => {
          const disabled = studio.state().disabledPatterns.filter((x) => x !== id)
          studio.state().disabledPatterns = disabled
          if (!disabled.includes(id)) {
            studio.inheritCurrencyOntoPattern(id)
          }
          studio.ctx.saveSettings({
            ...studio.ctx.readForm(),
            disabledPatterns: studio.state().disabledPatterns,
          })
          studio.paintCatalogBrowser()
          studio.paintPatterns()
          studio.ctx.paintSession()
          studio.ctx.scheduleStreamMenuPush()
          studio.setCoinMatrixStatus(`Added ${patternLabel(id)} to tip menu`)
        },
      },
    )
    const toyBit = toy ? ` for ${toy.name}` : ''
    studio.$('pattern-catalog-count').textContent =
      shown === total
        ? `${total} built-in patterns${toyBit} · × on a tip card removes it · Add to menu here to restore`
        : `${shown} of ${total} built-in patterns${toyBit} · × on a tip card removes it · Add to menu here to restore`
  }

  studio.openPatternCatalog = function openPatternCatalog() {
    studio.fillCatalogToySelect()
    studio.$('pattern-catalog').hidden = false
    studio.paintCatalogBrowser()
    if (typeof studio._releaseCatalogTrap === 'function') studio._releaseCatalogTrap()
    studio._releaseCatalogTrap = trapFocus(studio.$('pattern-catalog'))
    studio.$<HTMLInputElement>('pattern-catalog-search').focus()
  }

  studio.closePatternCatalog = function closePatternCatalog() {
    if (typeof studio._releaseCatalogTrap === 'function') {
      studio._releaseCatalogTrap()
      studio._releaseCatalogTrap = null
    }
    studio.$('pattern-catalog').hidden = true
  }

  studio.hasTipWallet = function hasTipWallet() {
    return isAddress(studio.state().receive.trim())
  }

  studio.openNeedWalletPopup = function openNeedWalletPopup() {
    studio.$('export-need-wallet-modal').hidden = false
    document.getElementById('btn-export-need-wallet-ok')?.focus()
  }

  studio.closeNeedWalletPopup = function closeNeedWalletPopup() {
    studio.$('export-need-wallet-modal').hidden = true
  }

  studio.requireTipWalletForExport = function requireTipWalletForExport() {
    if (studio.hasTipWallet()) return true
    studio.openNeedWalletPopup()
    return false
  }

  studio.openShareCardModal = function openShareCardModal() {
    if (!studio.requireTipWalletForExport()) return
    studio.$('menu-share-modal').hidden = false
    document.getElementById('btn-export-menu-jpg')?.focus()
  }

  studio.closeShareCardModal = function closeShareCardModal() {
    studio.$('menu-share-modal').hidden = true
  }

  /** Prefill Create pattern from a catalog entry (new custom id on save). */
  studio.openPatternWizardFromTemplate = function openPatternWizardFromTemplate(
    sourceId: PatternId,
    opts?: { fromCatalog?: boolean },
  ) {
    const p = getPattern(sourceId) || getCatalogPattern(sourceId)
    if (!p) {
      studio.openPatternWizard('create', undefined, opts)
      return
    }
    studio.wizardReturnToCatalog = Boolean(opts?.fromCatalog)
    studio.setWizardErr(null)
    studio.$<HTMLInputElement>('wizard-mode').value = 'create'
    const title = studio.$('pattern-wizard-title')
    fillTagList(
      studio.$<HTMLDataListElement>('wizard-tag-list'),
      patternTags().filter((t) => t),
    )
    title.textContent = 'Create pattern'
    studio.$<HTMLInputElement>('wizard-id').value = ''
    studio.$<HTMLInputElement>('wizard-name').value = `${p.name} copy`
    studio.$<HTMLInputElement>('wizard-blurb').value = p.blurb
    studio.$<HTMLInputElement>('wizard-tag').value = p.tag || 'custom'
    studio.$<HTMLInputElement>('wizard-price').value = String(
      studio.state().patternPrices[p.id] ?? p.price,
    )
    studio.$<HTMLInputElement>('wizard-interval').value = String(p.intervalMs || 400)
    studio.wizardStrengths = p.strengths.slice()
    studio.wizardStepMotors = (p.stepMotors || []).slice() as StepMotorCode[]
    while (studio.wizardStepMotors.length < studio.wizardStrengths.length) {
      studio.wizardStepMotors.push(0)
    }
    studio.wizardStepMotors = studio.wizardStepMotors.slice(0, studio.wizardStrengths.length)
    studio.wizardLanes = patternMotorLanes(p, 2)
    fillWizardNeeds(studio.$('wizard-needs'), patternNeeds(p))
    studio.paintWizardStrengths()
    studio.$('pattern-wizard').hidden = false
    studio.$<HTMLInputElement>('wizard-name').focus()
  }

  studio.commitPatternWizard = function commitPatternWizard() {
    const mode = studio.$<HTMLInputElement>('wizard-mode').value as WizardMode
    const intervalMs = Number(studio.$<HTMLInputElement>('wizard-interval').value)
    const multi = studio.wizardShowMotors()
    studio.readWizardDraft()
    const lanes = multi ? studio.wizardLanes : []
    const strengths = studio.wizardStrengths
    const stepMotors = multi ? studio.stepMotorsFromLanes(lanes) : studio.wizardStepMotors
    if (!strengths.length) {
      studio.setWizardErr('Add at least one strength step.')
      return
    }
    const price = Number(studio.$<HTMLInputElement>('wizard-price').value)
    const name = studio.$<HTMLInputElement>('wizard-name').value
    if (!name.trim()) {
      studio.setWizardErr('Name is required.')
      studio.$<HTMLInputElement>('wizard-name').focus()
      return
    }

    let id = studio.$<HTMLInputElement>('wizard-id').value.trim()
    if (mode === 'create' || !id) id = newCustomPatternId()

    const needs = readWizardNeeds(studio.$('wizard-needs'))
    studio.checkWizardDuplicate()

    const base = mode === 'edit' ? getPattern(id) : undefined
    const def = defFromWizardFields({
      id,
      name,
      blurb: studio.$<HTMLInputElement>('wizard-blurb').value,
      tag: studio.$<HTMLInputElement>('wizard-tag').value,
      price: Number.isFinite(price) && price >= 0 ? price : 0,
      intervalMs,
      strengths,
      stepMotors: needs.includes('multi') ? stepMotors : undefined,
      motorStrengths: needs.includes('multi') && lanes.length ? lanes : undefined,
      kind: base?.kind ?? 'pattern',
      preset: base?.preset,
      intensity: base?.intensity,
      needs,
    })
    if (!def) {
      studio.setWizardErr('Could not save pattern.')
      return
    }

    if (isCatalogPattern(id)) {
      studio.state().patternOverrides = { ...studio.state().patternOverrides, [id]: def }
    } else {
      const list = studio.state().customPatterns.filter((c) => c.id !== id)
      list.push(def)
      studio.state().customPatterns = list
    }

    studio.state().patternPrices = { ...studio.state().patternPrices, [id]: def.price }
    if (mode === 'create') {
      studio.state().defaultPattern = id
    }
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      customPatterns: studio.state().customPatterns,
      patternOverrides: studio.state().patternOverrides,
      patternPrices: studio.state().patternPrices,
      defaultPattern: studio.state().defaultPattern,
    })
    studio.closePatternWizard()
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  studio.resetPatternToDefault = function resetPatternToDefault(id: PatternId) {
    if (!isCatalogPattern(id)) return
    const stock = getCatalogPattern(id)
    if (!stock) return
    if (
      !confirm(
        `Restore “${stock.name}” to the built-in pattern and default tip price?`,
      )
    ) {
      return
    }
    const { [id]: _drop, ...rest } = studio.state().patternOverrides
    studio.state().patternOverrides = rest
    studio.state().patternPrices = { ...studio.state().patternPrices, [id]: stock.price }
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      patternOverrides: studio.state().patternOverrides,
      patternPrices: studio.state().patternPrices,
    })
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  studio.deleteCustomPattern = function deleteCustomPattern(id: PatternId) {
    if (!isCustomPattern(id)) return
    const p = getPattern(id)
    if (
      !confirm(
        `Delete custom pattern “${p?.name || id}”? This cannot be undone.`,
      )
    ) {
      return
    }
    studio.state().customPatterns = studio.state().customPatterns.filter((c) => c.id !== id)
    const prices = { ...studio.state().patternPrices }
    delete prices[id]
    studio.state().patternPrices = prices
    const ratings = { ...studio.state().patternRatings }
    delete ratings[id]
    studio.state().patternRatings = ratings
    studio.state().disabledPatterns = studio.state().disabledPatterns.filter((x) => x !== id)
    studio.state().featuredPatterns = studio.state().featuredPatterns.filter((x) => x !== id)
    if (studio.state().defaultPattern === id) {
      studio.state().defaultPattern = PATTERNS.find((x) => x.id !== id)?.id || 'wave'
    }
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      customPatterns: studio.state().customPatterns,
      patternPrices: studio.state().patternPrices,
      patternRatings: studio.state().patternRatings,
      disabledPatterns: studio.state().disabledPatterns,
      featuredPatterns: studio.state().featuredPatterns,
      defaultPattern: studio.state().defaultPattern,
    })
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

}
