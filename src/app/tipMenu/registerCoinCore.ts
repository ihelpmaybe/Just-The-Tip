// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import type { TipMenuStudioBag } from './studioState'
import { registerCoinBoard } from './registerCoinBoard'
import { registerCoinScale } from './registerCoinScale'

/** Coin matrix + paint whitelist core for tip-menu studio. */
export function registerCoinCore(studio: TipMenuStudioBag): void {
  registerCoinBoard(studio)
  registerCoinScale(studio)
}
