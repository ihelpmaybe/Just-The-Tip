/**
 * Strip high-risk tags/handlers from operator custom OBS HTML.
 * Templates stay HTML (tokens like {{title}}); this is not a full HTML sanitizer.
 */
const BLOCKED_TAGS =
  /\b(?:script|iframe|object|embed|link|meta|base|form|input|button|textarea|select)\b/i

export function sanitizeCustomHtml(raw: string): string {
  let s = String(raw || '')
  // Remove blocked elements and their contents when possible.
  s = s.replace(
    /<\s*(script|iframe|object|embed|form)(\s[^>]*)?>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    '',
  )
  s = s.replace(
    /<\s*(script|iframe|object|embed|link|meta|base|form|input|button|textarea|select)(\s[^>]*)?\/?\s*>/gi,
    '',
  )
  // Drop inline event handlers and javascript: URLs.
  s = s.replace(/\son[a-z]+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi, '')
  s = s.replace(
    /\b(href|src|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi,
    '$1=$2#$2',
  )
  s = s.replace(/\b(href|src|xlink:href)\s*=\s*javascript:[^\s>]*/gi, '$1=#')
  // Defense if a blocked tag name somehow remains as a start tag.
  if (BLOCKED_TAGS.test(s) && /<\s*(?:script|iframe|object|embed)\b/i.test(s)) {
    s = s.replace(/<\s*(?:script|iframe|object|embed)\b[^>]*>/gi, '')
  }
  return s
}
