import type { TipMenuExportInput } from '../tipMenuTypes'

export function tipMenuDownloadName(_input?: TipMenuExportInput): string {
  // Netlify Drop / static hosts serve the homepage from index.html only.
  return 'index.html'
}