import { chromeHtml } from './chrome'
import { pageMainHtml } from './pageMain'
import { pageLiveHtml } from './pageLive'
import { pageSettingsHtml } from './pageSettings'
import { pageMenuHtml } from './pageMenu'
import { drawerHtml } from './drawer'

/** Full app shell HTML (pages + drawer + hub footer outside main). */
export function appShellHtml(): string {
  return (
    chromeHtml() +
    '<main id="app-main">' +
    pageMainHtml() +
    pageLiveHtml() +
    pageSettingsHtml() +
    pageMenuHtml() +
    '</main>' +
    drawerHtml() +
    '<div id="ihmb-footer" data-ihmb-site="just-the-tip"></div>'
  )
}
