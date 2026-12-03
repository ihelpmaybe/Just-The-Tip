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
  <title>${APP_NAME} · Stream carousel</title>
${overlayQrPageStyle()}
</head>
${overlayQrPageBody()}
${overlayQrPageScript(brandFallback)}
</html>`
}
