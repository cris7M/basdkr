/**
 * Split full HTML document into structure (html), CSS text, and JS text.
 * Used when receiving preview-html-update from iframe so we don't overwrite
 * index.html with the merged blob; we keep index.html, styles.css, script.js separate.
 * Skips <script data-nd-tools="1"> (injected by the app for pointer/text tools).
 */
export function splitInlineFromHtml(html) {
  if (!html || typeof html !== 'string') return { html: html || '', css: null, js: null }
  let css = null
  let js = null

  // Extract <style>...</style> content (allow attributes like type="text/css")
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi
  let styleMatch
  const styleBlocks = []
  while ((styleMatch = styleRegex.exec(html)) !== null) {
    const content = styleMatch[1].trim()
    if (content) styleBlocks.push(content)
  }
  if (styleBlocks.length) css = styleBlocks.join('\n\n')
  html = html.replace(styleRegex, '')

  // Extract <script>...</script> content but skip our injected tools script
  const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi
  let scriptMatch
  const scriptBlocks = []
  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    const attrs = (scriptMatch[1] || '').toLowerCase()
    if (attrs.includes('data-nd-tools') || attrs.includes('src=')) continue
    const content = scriptMatch[2].trim()
    if (content) scriptBlocks.push(content)
  }
  if (scriptBlocks.length) js = scriptBlocks.join('\n\n')
  // Remove all inline script tags from html (user script is now in js; tools script we don't store)
  html = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')

  html = html.replace(/\n\s*\n\s*\n/g, '\n\n').trim()
  return { html, css, js }
}

const HAS_LINK_STYLES = /<link[^>]+href=["']styles\.css["'][^>]*>/i
const HAS_SCRIPT_SRC = /<script[^>]+src=["']script\.js["']/i
const LINK_STYLES = /<link[^>]*href=["']styles\.css["'][^>]*\/?>/i
const SCRIPT_SRC = /<script[^>]*src=["']script\.js["'][^>]*>[\s\S]*?<\/script>/i

/**
 * Ensure index.html contains link to styles.css and script.js so the project works when downloaded.
 * Call after splitting so the saved HTML references external files.
 */
export function ensureHtmlHasAssetLinks(html, { hasCss = true, hasJs = true } = {}) {
  if (!html || typeof html !== 'string') return html
  let out = html
  if (hasCss && !HAS_LINK_STYLES.test(out)) {
    out = out.includes('</head>')
      ? out.replace('</head>', '<link rel="stylesheet" href="styles.css"></head>')
      : out.replace('<body>', '<link rel="stylesheet" href="styles.css"><body>')
  }
  if (hasJs && !HAS_SCRIPT_SRC.test(out)) {
    out = out.includes('</body>')
      ? out.replace('</body>', '<script src="script.js"></script></body>')
      : out + '<script src="script.js"></script>'
  }
  return out
}

/**
 * Replace <link href="styles.css"> and <script src="script.js"> with inline content for iframe preview.
 * Returns the full HTML string to write to the iframe.
 */
export function resolveAssetLinksForPreview(html, cssContent = '', jsContent = '') {
  if (!html || typeof html !== 'string') return html
  let out = html
  if (cssContent && LINK_STYLES.test(out)) {
    out = out.replace(LINK_STYLES, `<style>${cssContent}</style>`)
  }
  if (jsContent && SCRIPT_SRC.test(out)) {
    out = out.replace(SCRIPT_SRC, `<script>${jsContent}</script>`)
  }
  return out
}
