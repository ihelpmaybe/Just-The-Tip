import type { LovenseToy } from '../lovense'

export type PlaySession = {
  id: number
  toyId: string
  name: string
  driveAxis: LovenseToy['driveAxis'] | null
  stopAt: number
  timer: ReturnType<typeof setTimeout> | null
  waitResolve: (() => void) | null
}
