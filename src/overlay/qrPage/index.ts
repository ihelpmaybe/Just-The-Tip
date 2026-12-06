/** OBS Browser Source: tip QR + optional toolbox carousel. */
import { APP_NAME } from '../../version.ts'

import { overlayQrPageStyle } from './pageStyle'
import { overlayQrPageBody } from './pageBody'
import { overlayQrPageScript } from './pageScript'

export function overlayQrPageHtml(): string {
  const brandFallback = JSON.stringify(APP_NAME)
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https: http:; connect-src 'self'; form-action 'none'" />
  <title>${APP_NAME} · Stream carousel</title>
${overlayQrPageStyle()}
</head>
${overlayQrPageBody()}
${overlayQrPageScript(brandFallback)}
</html>`
}
