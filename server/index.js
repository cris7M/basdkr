import 'dotenv/config'
import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))

// Support both UPPERCASE and lowercase env (match Python get_settings() / pydantic style)
function env(key) {
  const upper = key.toUpperCase()
  return process.env[upper] ?? process.env[key] ?? ''
}

const azure = {
  apiKey: env('azure_openai_api_key') || env('AZURE_OPENAI_API_KEY'),
  endpoint: (env('azure_openai_endpoint') || env('AZURE_OPENAI_ENDPOINT')).replace(/\/$/, ''),
  apiVersion: env('azure_openai_api_version') || env('AZURE_OPENAI_API_VERSION') || '2024-02-15-preview',
  deployment: env('azure_openai_deployment') || env('AZURE_OPENAI_DEPLOYMENT') || 'gpt-5',
  fastDeployment: env('azure_openai_fast_deployment') || env('AZURE_OPENAI_FAST_DEPLOYMENT') || 'gpt-4o',
}

// Use fast deployment (gpt-4o) for all chat so we get reliable text + HTML; gpt-5 often returns empty content / finish_reason length
const getDeployment = () => azure.fastDeployment || azure.deployment

function extractCodeBlocks(text) {
  const htmlMatch = text.match(/```html\s*([\s\S]*?)```/i)
  const cssMatch = text.match(/```css\s*([\s\S]*?)```/i)
  const jsMatch = text.match(/```(?:javascript|js)\s*([\s\S]*?)```/i)
  let html = htmlMatch ? htmlMatch[1].trim() : null
  let css = cssMatch ? cssMatch[1].trim() : null
  let js = jsMatch ? jsMatch[1].trim() : null

  if (html && !html.toLowerCase().includes('<!doctype') && !html.toLowerCase().startsWith('<html')) {
    html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Preview</title></head><body>${html}</body></html>`
  }

  if (html) {
    const split = splitInlineFromHtml(html)
    html = split.html
    if (split.css) css = css ? `${css}\n\n${split.css}` : split.css
    if (split.js) js = js ? `${js}\n\n${split.js}` : split.js
  }

  return { html, css: css || null, js: js || null }
}

function splitInlineFromHtml(html) {
  if (!html || typeof html !== 'string') return { html: html || '', css: null, js: null }
  let css = null
  let js = null
  // Permissive: allow whitespace, newlines, any attributes (e.g. type="text/css")
  const styleRegex = /<style\s*[^>]*>([\s\S]*?)<\/style\s*>/gi
  let styleMatch
  const styleBlocks = []
  while ((styleMatch = styleRegex.exec(html)) !== null) {
    const content = (styleMatch[1] || '').trim()
    if (content) styleBlocks.push(content)
  }
  if (styleBlocks.length) css = styleBlocks.join('\n\n')
  html = html.replace(/<style\s*[^>]*>[\s\S]*?<\/style\s*>/gi, '')

  // Inline script only (exclude <script src=)
  const scriptRegex = /<script\s*(?!src=)[^>]*>([\s\S]*?)<\/script\s*>/gi
  let scriptMatch
  const scriptBlocks = []
  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    const content = (scriptMatch[1] || '').trim()
    if (content) scriptBlocks.push(content)
  }
  if (scriptBlocks.length) js = scriptBlocks.join('\n\n')
  html = html.replace(/<script\s*(?!src=)[^>]*>[\s\S]*?<\/script\s*>/gi, '')

  html = html.replace(/\n\s*\n\s*\n/g, '\n\n').trim()
  return { html, css, js }
}

function ensureAssetLinks(html, hasCss, hasJs) {
  if (!html || typeof html !== 'string') return html
  let out = html
  if (hasCss && !/<link[^>]+href\s*=\s*["']styles\.css["']/i.test(out)) {
    out = out.includes('</head>')
      ? out.replace('</head>', '<link rel="stylesheet" href="styles.css"></head>')
      : out.replace('<body>', '<link rel="stylesheet" href="styles.css"><body>')
  }
  if (hasJs && !/<script[^>]+src\s*=\s*["']script\.js["']/i.test(out)) {
    out = out.includes('</body>')
      ? out.replace('</body>', '<script src="script.js"></script></body>')
      : out + '<script src="script.js"></script>'
  }
  return out
}

app.post('/api/chat', async (req, res) => {
  console.log('[POST /api/chat] request received')
  try {
    const { prompt, referenceUrl, screenshotDataUrl } = req.body
    if (!azure.apiKey || !azure.endpoint) {
      console.error('[POST /api/chat] Missing Azure config (AZURE_OPENAI_API_KEY or AZURE_OPENAI_ENDPOINT)')
      return res.status(500).json({
        error: 'Server missing Azure OpenAI config.',
        details: 'Set AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT in .env and restart the server (npm run dev:all).',
      })
    }

    const hasImage = !!screenshotDataUrl
    const deploy = getDeployment()
    const url = `${azure.endpoint}/openai/deployments/${encodeURIComponent(deploy)}/chat/completions?api-version=${azure.apiVersion}`

    let userContent
    if (hasImage) {
      userContent = [
        { type: 'text', text: buildUserPrompt(prompt, referenceUrl) },
        { type: 'image_url', image_url: { url: screenshotDataUrl } },
      ]
    } else {
      userContent = [{ type: 'text', text: buildUserPrompt(prompt, referenceUrl) }]
    }

    // Build Azure body with ONLY messages + max_completion_tokens (never max_tokens)
    const messages = [
      {
        role: 'system',
        content: `You are a front-end expert. The user is building a UI in an in-app editor.

RULES:
1. You MUST reply with a brief 1-2 sentence explanation first.
2. You MUST output three code blocks. The app saves them to index.html, styles.css, and script.js.
   - \`\`\`html ... \`\`\` — Full HTML. In <head> include: <link rel="stylesheet" href="styles.css">. Before </body> include: <script src="script.js"></script>. Do NOT put inline <style> or <script> content; only these links.
   - \`\`\`css ... \`\`\` — All CSS (saved to styles.css).
   - \`\`\`js ... \`\`\` or \`\`\`javascript ... \`\`\` — All JavaScript (saved to script.js). Omit the js block if no interactivity; then omit <script src="script.js"> from HTML.
3. The HTML must work when opened with styles.css and script.js in the same folder. If you use a single HTML block with inline <style> or <script>, the app will split them automatically.

Example:
\`\`\`html
<!DOCTYPE html><html><head><meta charset="utf-8"><title>Demo</title><link rel="stylesheet" href="styles.css"></head><body>...</body></html>
\`\`\`
(Add <script src="script.js"></script> before </body> if you output a js block.)
\`\`\`css
body { margin: 0; }
\`\`\`
\`\`\`js
// optional
\`\`\``,
      },
      { role: 'user', content: userContent },
    ]
    const bodyString = JSON.stringify({
      messages,
      max_completion_tokens: 4096,
    })

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': azure.apiKey,
      },
      body: bodyString,
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Azure OpenAI error', response.status, errText)
      let details = errText
      try {
        const errJson = JSON.parse(errText)
        details = errJson.error?.message || errJson.message || errJson.error?.code || errText
      } catch (_) {}
      return res.status(response.status).json({
        error: `Azure OpenAI request failed (${response.status})`,
        details: details.slice(0, 800),
      })
    }

    const data = await response.json()
    const rawMessage = data.choices?.[0]?.message
    let content = rawMessage?.content

    if (content == null && rawMessage) {
      content = rawMessage.text || rawMessage.input || ''
    }
    if (Array.isArray(content)) {
      content = content
        .map((p) => (typeof p === 'string' ? p : p?.text ?? p?.content ?? p?.output ?? p?.input ?? (typeof p?.message === 'string' ? p.message : '')))
        .join('')
    } else if (content && typeof content === 'object') {
      content = content.content ?? content.text ?? content.output ?? content.input ?? (typeof content.message === 'string' ? content.message : '')
    }
    if (typeof content !== 'string') content = ''
    content = String(content).trim()

    if (!content && rawMessage) {
      const keys = Object.keys(rawMessage)
      console.warn('[POST /api/chat] Azure returned empty content. message keys:', keys)
      if (rawMessage.refusal) console.warn('[POST /api/chat] refusal:', String(rawMessage.refusal).slice(0, 200))
    }
    const finishReason = data.choices?.[0]?.finish_reason
    if (finishReason && finishReason !== 'stop') {
      console.log('[POST /api/chat] finish_reason:', finishReason)
    }

    let { html, css, js } = extractCodeBlocks(content)
    if (!html && content && /<html|<!doctype|<div|<section/i.test(content)) {
      const anyBlock = content.match(/```(?:html)?\s*([\s\S]*?)```/i)
      if (anyBlock) {
        const raw = anyBlock[1].trim()
        const wrapped = raw.toLowerCase().includes('<!doctype') || raw.toLowerCase().startsWith('<html')
          ? raw
          : `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Preview</title></head><body>${raw}</body></html>`
        const split = splitInlineFromHtml(wrapped)
        html = ensureAssetLinks(split.html, !!split.css || !!css, !!split.js || !!js)
        css = split.css || css || null
        js = split.js || js || null
        return res.json({ content, html, css, js })
      }
    }

    if (html && (css || js)) html = ensureAssetLinks(html, !!css, !!js)
    const outContent = content || "The model returned no text. If the preview is still empty, the model may not have included an ```html``` code block. Try asking again or use the Edit tool to write HTML manually."
    console.log('[POST /api/chat] success, content length:', content.length, 'html:', !!html, 'css:', !!css, 'js:', !!js)
    res.json({ content: outContent, html: html || null, css: css || null, js: js || null })
  } catch (err) {
    console.error('[POST /api/chat] error:', err.message)
    res.status(500).json({ error: err.message || 'Server error' })
  }
})

function buildUserPrompt(prompt, referenceUrl) {
  let text = prompt && prompt.trim() ? prompt.trim() : 'Generate a single-page UI based on the reference below.'
  if (referenceUrl && referenceUrl.trim()) {
    text += `\n\nUse this URL as reference for layout or style: ${referenceUrl.trim()}`
  }
  return text
}

// Health check: confirms you're running the server that uses max_completion_tokens only
app.get('/api/health', (req, res) => {
  res.json({ ok: true, useMaxCompletionTokens: true, noMaxTokens: true })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`API server http://localhost:${PORT} (useMaxCompletionTokens only)`))
